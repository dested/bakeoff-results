// Canvas visual effects: bubbles, rainbow paint, farts, stars, confetti, parades, moon and sunrise.
import { LANDS, LAND_ORDER, clamp, lerp, WIND_TUCK_AT, WIND_SLEEP_AT } from './core.js';
import { heartPath } from './puff.js';

const RAINBOW = ['#ff6fae', '#ffa653', '#ffe45c', '#7ee08f', '#63ccff', '#b28bff'];
const CONFETTI = ['#ff6fae', '#ffd84f', '#6fe3ff', '#8ff0a8', '#b28bff', '#ffa653', '#ffffff'];

function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function rnd(a = 1, b) { if (b === undefined) return Math.random() * a; return a + Math.random() * (b - a); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function star5(ctx, x, y, R, r, n = 5, rot = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n;
    const rr = i % 2 === 0 ? R : r;
    const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}
function star4(ctx, x, y, R) {
  ctx.beginPath();
  ctx.moveTo(x, y - R);
  ctx.quadraticCurveTo(x + R * 0.18, y - R * 0.18, x + R, y);
  ctx.quadraticCurveTo(x + R * 0.18, y + R * 0.18, x, y + R);
  ctx.quadraticCurveTo(x - R * 0.18, y + R * 0.18, x - R, y);
  ctx.quadraticCurveTo(x - R * 0.18, y - R * 0.18, x, y - R);
  ctx.fill();
}
function heart(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.85);
  ctx.bezierCurveTo(x - s * 1.3, y + s * 0.1, x - s * 0.9, y - s * 0.95, x, y - s * 0.28);
  ctx.bezierCurveTo(x + s * 0.9, y - s * 0.95, x + s * 1.3, y + s * 0.1, x, y + s * 0.85);
  ctx.closePath();
  ctx.fill();
}
function note(ctx, x, y, s, color) {
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = s * 0.22; ctx.lineCap = 'round';
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.15);
  ctx.beginPath(); ctx.ellipse(-s * 0.25, s * 0.45, s * 0.42, s * 0.3, -0.35, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(s * 0.12, s * 0.4); ctx.lineTo(s * 0.12, -s * 0.62); ctx.quadraticCurveTo(s * 0.62, -s * 0.56, s * 0.56, -s * 0.08); ctx.stroke();
  ctx.restore();
}

export class FX {
  constructor(mainCanvas, overlayCanvas, game) {
    this.main = mainCanvas;
    this.overlay = overlayCanvas;
    this.game = game;
    this.W = 1000; this.H = 800; this.dpr = 1;
    this.clock = 0;
    this.bubbles = []; // sprites
    this.particles = [];
    this.puffs = [];
    this.rings = [];
    this.ribbons = new Map();
    this.slideRibbons = [];
    this.arcs = [];
    this.timers = [];
    this.bigBubble = null;
    this.parade = null;
    this.fishes = [];
    this.splashes = [];
    this.ambientT = 0;
    this.sleepFloatT = 0;
    this.discoSparkT = 0;
    this.surfSparks = [];
    this.makeSprites();
    this.resize(game.W, game.H, window.devicePixelRatio || 1);
  }

  makeSprites() {
    this.bubbleSprites = [];
    for (let k = 0; k < 12; k++) this.bubbleSprites.push(this._bubbleSprite(k / 12));
    this.sparkSprite = this._sparkSprite();
  }

  _bubbleSprite(hue) {
    const S = 256;
    const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d');
    const cx = S / 2, R = S * 0.475;
    const grd = g.createRadialGradient(cx * 0.9, cx * 0.86, R * 0.1, cx, cx, R);
    const h = hue * 360;
    grd.addColorStop(0, 'rgba(255,255,255,0.04)');
    grd.addColorStop(0.52, 'rgba(255,255,255,0.07)');
    grd.addColorStop(0.7, `hsla(${h},100%,88%,0.16)`);
    grd.addColorStop(0.84, `hsla(${(h + 47) % 360},95%,76%,0.46)`);
    grd.addColorStop(0.93, `hsla(${(h + 110) % 360},95%,82%,0.72)`);
    grd.addColorStop(0.975, 'rgba(255,255,255,0.92)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(cx, cx, R, 0, Math.PI * 2); g.fill();
    g.strokeStyle = `hsla(${(h + 60) % 360},95%,82%,0.55)`; g.lineWidth = 5; g.beginPath(); g.arc(cx, cx, R * 0.96, 0, Math.PI * 2); g.stroke();
    // highlights
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 13;
    g.beginPath(); g.arc(cx, cx, R * 0.73, Math.PI * 0.98, Math.PI * 1.34); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,0.65)'; g.lineWidth = 7;
    g.beginPath(); g.arc(cx, cx, R * 0.83, Math.PI * 0.3, Math.PI * 0.44); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.92)';
    star4(g, cx + R * 0.36, cx - R * 0.5, R * 0.13);
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.beginPath(); g.arc(cx - R * 0.52, cx + R * 0.38, R * 0.055, 0, Math.PI * 2); g.fill();
    return c;
  }

  _sparkSprite() {
    const S = 96; const c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'); const cx = S / 2;
    const grd = g.createRadialGradient(cx, cx, 0, cx, cx, cx);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.25, 'rgba(255,248,200,0.85)'); grd.addColorStop(1, 'rgba(255,240,180,0)');
    g.fillStyle = grd; g.fillRect(0, 0, S, S);
    return c;
  }

  resetFrames() {
    const d = this.dpr;
    for (const c of [this.main, this.overlay]) {
      const ctx = c.getContext('2d');
      ctx.setTransform(d, 0, 0, d, 0, 0);
    }
  }

  resize(W, H, dpr) {
    this.W = W; this.H = H; this.dpr = Math.min(dpr || 1, 2.5);
    for (const c of [this.main, this.overlay]) {
      c.width = Math.round(W * this.dpr); c.height = Math.round(H * this.dpr);
    }
    this.resetFrames();
  }

  clearAll() {
    this.particles.length = 0; this.puffs.length = 0; this.rings.length = 0; this.ribbons.clear();
    this.slideRibbons.length = 0; this.arcs.length = 0; this.parade = null; this.fishes.length = 0; this.splashes.length = 0; this.bigBubble = null; this.timers.length = 0; this.surfSparks.length = 0;
  }

  later(delay, fn) { this.timers.push({ t: this.clock + delay, fn }); }

  // ================= event handling =================
  handle(ev) {
    const g = this.game;
    switch (ev.type) {
      case 'welcome':
        this.burstHearts(ev.x, ev.y - g.layout.puff.size * 0.25, 6);
        this.burstStars(ev.x, ev.y, 14);
        break;
      case 'tap': {
        const col = `hsl(${Math.floor(ev.hue * 360)},95%,78%)`;
        this.ring(ev.x, ev.y, 10, 58, 0.45, col, 6);
        this.burstStars(ev.x, ev.y, 5, { speed: 150, size: 9, life: 0.6 });
        this.spark(ev.x, ev.y, 20);
        break;
      }
      case 'softTap':
        this.ring(ev.x, ev.y, 8, 46, 0.9, '#fff2b0', 4);
        this.burstStars(ev.x, ev.y, 3, { speed: 60, size: 8, life: 1.0, palette: ['#fff3b0', '#ffe0f5', '#d6e6ff'] });
        break;
      case 'pop':
        this._onPop(ev);
        break;
      case 'trailStart':
        this.ribbons.set(ev.id, { id: ev.id, pts: [{ x: ev.x, y: ev.y }], hold: 0, fade: 0, width: clamp(Math.min(this.W, this.H) * 0.032, 15, 32), land: ev.land, ended: false, age: 0 });
        break;
      case 'trailPoint': {
        const r = this.ribbons.get(ev.id);
        if (r) {
          const last = r.pts[r.pts.length - 1];
          if (!last || Math.hypot(ev.x - last.x, ev.y - last.y) > 3) r.pts.push({ x: ev.x, y: ev.y });
          if (r.pts.length > 180) r.pts.splice(0, r.pts.length - 180);
        }
        break;
      }
      case 'trailEnd': {
        const r = this.ribbons.get(ev.id);
        if (r) { r.ended = true; if (r.pts.length < 2 && ev.path && ev.path.length > 1) r.pts = ev.path.slice(); }
        break;
      }
      case 'trailNote': {
        this.addParticle({ kind: 'note', x: ev.x + rnd(-8, 8), y: ev.y - 6, vx: rnd(-20, 20), vy: rnd(-70, -40), life: 0.9, max: 0.9, size: rnd(10, 14), color: pick(['#ffffff', '#ffe36b', '#ffb3e2', '#b8f0ff']), rot: rnd(-0.3, 0.3) });
        break;
      }
      case 'horn': this._onHorn(ev); break;
      case 'rump': this._onRump(ev); break;
      case 'giggle': this._onGiggle(ev); break;
      case 'wish': this._onWish(ev); break;
      case 'rainbowArc': this._onRainbowArc(ev); break;
      case 'sparkleBurst': this.burstStars(ev.x, ev.y, ev.count || 18, { palette: ev.palette, speed: 280, size: 14, life: 1.2 }); break;
      case 'heartBurst': this.burstHearts(ev.x, ev.y, ev.count || 6); break;
      case 'confetti': this.confetti(ev.x, ev.y, ev.count || 26, ev.land); break;
      case 'tootsymphony': this._onTootSymphony(ev); break;
      case 'tootSolo': this._onTootSolo(ev); break;
      case 'bigBubbleStart':
        this.bigBubble = { start: this.clock, end: this.clock + 2.85, r: ev.r || g.layout.puff.size * 0.66 };
        break;
      case 'bigBubblePop':
        if (this.bigBubble) this._popBigBubbleAt(ev.x, ev.y);
        break;
      case 'splash':
        this._onSplash(ev);
        break;
      case 'fishJump':
        this._onFish(ev);
        break;
      case 'starShower':
        this._onStarShower(ev);
        break;
      case 'cloudPuff':
        this._onCloudPuff(ev.x, ev.y, ev.power || 1);
        break;
      case 'slideRibbon':
        this.slideRibbons.push({ ...ev, born: this.clock, dur: 2.8 });
        this._onCloudPuff(ev.start.x, ev.start.y, 1.2, true);
        break;
      case 'slideWhoosh':
        this.burstStars(g.layout.puff.cx, g.layout.puff.cy, 6, { speed: 100, size: 9 });
        break;
      case 'spotlight':
        this.discoBurst();
        break;
      case 'parade':
        this._startParade();
        break;
      case 'castleStars':
        this._onCastleStars(ev);
        break;
      case 'friend':
        this._onFriend(ev);
        break;
      case 'unlock':
        this._onUnlock(ev);
        break;
      case 'tuck':
        this._onTuck();
        break;
      case 'windDown':
        this.burstStars(g.layout.puff.cx, g.layout.puff.cy, 8, { speed: 90, size: 10, palette: ['#fff3b0', '#c6b8ff', '#bfe8ff'] });
        break;
      case 'asleep':
        this.sleepFloatT = 0;
        break;
      case 'wake':
        this._onWake();
        break;
      case 'travel':
        if (!ev.waking) this.clearAll();
        break;
      case 'arrive':
        this._onArrive();
        break;
      case 'surprise':
        if (ev.kind === 'combo') this.burstHearts(ev.x, ev.y, 8);
        break;
      case 'surfTrail':
        for (const p of ev.path) this.surfSparks.push({ x: p.x, y: p.y, delay: (ev.dur || 1.2) * (ev.path.indexOf(p) / ev.path.length), life: 0.8, max: 0.8 });
        break;
      case 'surfStart':
        this.burstStars(g.layout.puff.cx, g.layout.puff.cy, 8, { speed: 140, size: 10 });
        break;
      case 'atlasOpen':
      case 'atlasClose':
        break;
      case 'uiPop':
        this.ring(ev.x, ev.y, 8, 40, 0.35, '#ffffff', 4);
        break;
      default: break;
    }
  }

  _hueColor(hue, light = 78) { return `hsl(${Math.floor(hue * 360)},95%,${light}%)`; }

  _onPop(ev) {
    const col = this._hueColor(ev.hue, 80);
    this.ring(ev.x, ev.y, ev.r * 0.7, ev.r * 1.9, 0.36, col, 5);
    this.ring(ev.x, ev.y, ev.r * 0.3, ev.r * 1.3, 0.25, '#ffffff', 3);
    const n = ev.special === 'dream' ? 16 : ev.special === 'star' ? 10 : Math.round(5 + ev.r / 12);
    for (let i = 0; i < n; i++) {
      const a = rnd(0, Math.PI * 2), sp = rnd(80, 240);
      this.addParticle({ kind: 'dot', x: ev.x + Math.cos(a) * ev.r * 0.4, y: ev.y + Math.sin(a) * ev.r * 0.4, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, drag: 2.4, gravity: 160, life: rnd(0.45, 0.8), max: 0.8, size: rnd(3, 7), color: pick([col, '#ffffff', this._hueColor((ev.hue + 0.2) % 1, 82)]) });
    }
    this.burstStars(ev.x, ev.y, ev.special === 'dream' ? 10 : 4, { speed: 170, size: 11, life: 0.75 });
    if (ev.special === 'dream') {
      this.burstHearts(ev.x, ev.y, 4);
      this.burstStars(ev.x, ev.y, 8, { speed: 230, size: 14, life: 1.1, palette: ['#fff3b0', '#ffc4ea', '#c6b8ff'] });
    }
    if (ev.special === 'star') {
      this.burstStars(ev.x, ev.y, 4, { speed: 80, size: 9, life: 1.0, palette: ['#fff3b0', '#ffffff'] });
    }
  }

  _onHorn(ev) {
    const g = this.game;
    const P = g.layout.puff;
    const x = ev.x, y = ev.y;
    const mega = ev.mega;
    const count = mega ? 26 : 11;
    const pal = {
      meadow: ['#ff86c8', '#ffd36b', '#8fe6b0', '#7fd8ff', '#b59cff', '#ffffff'],
      lagoon: ['#8ff2ff', '#ffffff', '#ffd36b', '#ffb3e2'],
      sky: ['#fff3a8', '#ffffff', '#ffb3e2', '#b8eaff'],
      disco: ['#ff7fe0', '#7fe9ff', '#ffe36b', '#ffffff'],
      castle: ['#fff3b0', '#d8c8ff', '#bfe8ff', '#ffffff'],
    }[ev.land] || CONFETTI;
    this.burstStars(x, y, count, { speed: mega ? 360 : 210, size: mega ? 15 : 12, life: 1.15, palette: pal, biasX: 0.8, biasY: -0.8 });
    this.ring(x, y, 10, mega ? 130 : 70, 0.5, '#fff2a8', 6);
    if (ev.land === 'meadow') {
      this.spawnMiniRainbow(x, y - 20, mega ? 0.9 : 0.55, mega ? 1.9 : 1.1);
      this.burstHearts(x + 20, y - 30, mega ? 6 : 2, pal);
    } else if (ev.land === 'lagoon') {
      for (let i = 0; i < (mega ? 14 : 7); i++) this.addParticle({ kind: 'droplet', x, y, vx: rnd(-140, 140), vy: rnd(-280, -120), gravity: 620, life: rnd(0.6, 1.0), max: 1.0, size: rnd(4, 8), color: pick(['#b8f6ff', '#ffffff', '#8fe6ff']) });
      for (let i = 0; i < 4; i++) this.addBubbleBit(x + rnd(-30, 30), y + rnd(-20, 20), pick(['#8fe9ff', '#ffffff', '#ffc4ea']));
    } else if (ev.land === 'sky') {
      this.spawnShootingStar(x, y - 30, x + rnd(160, 260) * (mega ? 1.3 : 1), y - rnd(160, 220), 0.8, pick(['#fff3a8', '#ffc4ea', '#b8eaff']));
    } else if (ev.land === 'disco') {
      this.ring(x, y, 20, mega ? 180 : 100, 0.45, '#ff8fe0', 7);
      this.confetti(x, y, mega ? 22 : 8, 'disco');
    } else if (ev.land === 'castle') {
      this.burstHearts(x, y, mega ? 7 : 2, ['#ffc4ea', '#fff3b0', '#d8c8ff']);
    }
    if (mega) this.confetti(g.layout.puff.zones.horn.x, g.layout.puff.zones.horn.y, 26, ev.land);
  }

  _onRump(ev) {
    const g = this.game;
    const land = ev.land;
    let pal;
    if (land === 'meadow') pal = ['#d8f7b8', '#fff3b0', '#ffe0f0', '#c8f4d8', '#e8ffd0'];
    else if (land === 'lagoon') pal = ['#b8f8ff', '#ffffff', '#a8f0e8', '#d8fbff'];
    else if (land === 'sky') pal = ['#ffffff', '#ffe0f0', '#e6dcff', '#d8f4ff', '#fff3b0'];
    else if (land === 'disco') pal = ['#ff9ae6', '#8ff0ff', '#ffe36b', '#ffffff', '#c6a8ff'];
    else pal = ['#e8dcff', '#fff3d8', '#ffd0ec', '#d0f0ff'];
    let count = ev.mega ? 20 : 11;
    let spread = ev.mega ? 1.5 : 1;
    const px = ev.px ?? g.layout.puff.cx, py = ev.py ?? g.layout.puff.cy;
    const baseR = clamp(Math.min(this.W, this.H) * 0.03, 14, 30) * (ev.mega ? 1.35 : 1) * (ev.wish ? 1.2 : 1);
    // puffs streaming away from Puff (to the left/up behind the tail)
    for (let i = 0; i < count; i++) {
      const ang = Math.PI * (0.88 + rnd(-0.36, 0.36)) + (i / count - 0.5) * 0.6;
      const sp = rnd(40, ev.mega ? 190 : 130) * spread;
      this.puffs.push({
        x: ev.x + rnd(-8, 8) + (i % 3) * 8, y: ev.y + rnd(-8, 8),
        vx: Math.cos(ang) * sp - rnd(10, 60), vy: Math.sin(ang) * sp * 0.6 - rnd(20, 60),
        r: baseR * rnd(0.6, 1.15), grow: rnd(24, 46), life: 0, max: rnd(0.8, 1.5) * (ev.mega ? 1.25 : 1),
        color: pick(pal), rot: rnd(-0.3, 0.3), vr: rnd(-0.6, 0.6), phase: rnd(0, 6),
      });
    }
    // ring waves
    for (let i = 0; i < (ev.mega ? 4 : 2); i++) {
      this.later(i * 0.09, () => this.ring(ev.x - 14, ev.y - 4, baseR * 0.5, baseR * (2.6 + i * 0.7), 0.55, i % 2 ? '#ffffff' : pal[0], 5));
    }
    // stars and notes
    this.burstStars(ev.x - 20, ev.y - 10, ev.mega ? 14 : 5, { speed: 170, size: 10, life: 0.9, palette: ['#fff3a8', '#ffffff', '#ffc4ea'] });
    const nc = ev.mega ? 4 : 2;
    for (let i = 0; i < nc; i++) this.later(i * 0.08, () => this.addParticle({ kind: 'note', x: ev.x + rnd(-24, 12), y: ev.y - rnd(10, 40), vx: rnd(-70, -20), vy: rnd(-120, -70), drag: 1.2, life: 1.2, max: 1.2, size: rnd(13, 18), color: pick(['#8fdd6b', '#ffffff', '#ffe36b', '#ff9fd8']), rot: rnd(-0.4, 0.4), vr: rnd(-1, 1) }));
    if (ev.mega) this.confetti(px, py, 18, land);
    if (land === 'sky') {
      // rocket ring below Puff
      this.ring(px, py + g.layout.puff.size * 0.3, 20, 140, 0.55, '#ffffff', 6);
    }
    if (land === 'castle') {
      this.burstHearts(ev.x, ev.y - 10, ev.mega ? 7 : 3, ['#ffc4ea', '#fff3b0', '#e6d8ff']);
    }
    if (land === 'disco') {
      this.spark(ev.x, ev.y, 26);
    }
  }

  _onGiggle(ev) {
    const g = this.game;
    const bx = (ev.face && ev.face.x) || ev.x + 40, by = (ev.face && ev.face.y) || ev.y - 20;
    this.burstHearts(bx + 16, by - 26, ev.kind === 'belly' ? 5 : 3);
    this.burstStars(bx + 10, by - 10, ev.kind === 'belly' ? 7 : 4, { speed: 120, size: 9, life: 0.8 });
    if (ev.kind === 'belly') {
      this.ring(ev.x, ev.y, g.layout.puff.size * 0.2, g.layout.puff.size * 0.5, 0.45, '#ffd0ec', 4);
    }
  }

  _onWish(ev) {
    const g = this.game;
    const L = g.layout;
    if (ev.px != null) this.ring(ev.px, ev.py, L.puff.size * 0.34, L.puff.size * 0.7, 0.5, '#ffffff', 4);
  }

  _onRainbowArc(ev) {
    this.arcs.push({ variant: ev.variant || 0, born: this.clock, dur: 4.6 });
    const P = this.game.layout.puff;
    for (let i = 0; i < 16; i++) {
      this.later(0.3 + i * 0.055, () => {
        const u = i / 15;
        const x = this.W * (0.1 + 0.8 * u);
        const y = this.H * (0.36 - Math.sin(u * Math.PI) * 0.25 + rnd(-0.06, 0.06));
        this.burstStars(x, y, 2, { speed: 80, size: 11, life: 0.9, palette: RAINBOW });
      });
    }
    this.burstHearts(P.cx, P.cy - P.size * 0.2, 8);
  }

  _onTootSymphony(ev) {
    const g = this.game;
    const P = g.layout.puff;
    const round = ev.round || 1;
    const notes = round === 1 ? [0.1, 0.58, 1.06, 1.62] : round === 2 ? [0.1, 0.5, 0.92, 1.34, 1.82, 2.3] : [0.1, 0.46, 0.82, 1.18, 1.54, 1.9, 2.26, 2.66];
    const n = notes.length;
    notes.forEach((t, i) => {
      this.later(t, () => {
        const tx = g.layout.puff.tail.x + g.state.puff.ox, ty = g.layout.puff.tail.y + g.state.puff.oy;
        const big = i === n - 1;
        this.tootPuffAt(tx, ty, 'lagoon', big);
        this.burstStars(tx - 10, ty - 10, big ? 8 : 3, { speed: 150, size: 10, life: 0.8 });
      });
    });
  }

  _onTootSolo(ev) {
    const g = this.game;
    const times = [0.04, 0.42, 0.76, 1.1, 1.44, 1.78, 2.12];
    const bigs = [false, false, true, false, false, true, true];
    times.forEach((t, i) => {
      this.later(t, () => {
        const tx = g.layout.puff.tail.x + g.state.puff.ox, ty = g.layout.puff.tail.y + g.state.puff.oy;
        this.tootPuffAt(tx, ty, 'disco', bigs[i], 0.76);
        const col = pick(['#ff7fe0', '#7fe9ff', '#ffe36b', '#ffffff', '#b28bff']);
        this.ring(tx, ty, 12, bigs[i] ? 130 : 70, 0.42, col, 5);
        this.burstStars(tx - 10, ty - 8, bigs[i] ? 8 : 3, { speed: 190, size: 11, life: 0.8, palette: ['#ff7fe0', '#7fe9ff', '#ffe36b', '#ffffff'] });
        if (bigs[i]) this.confetti(g.layout.puff.cx + rnd(-120, 120), g.layout.puff.cy - 60, 10, 'disco');
      });
    });
  }

  tootPuffAt(x, y, land, mega, power = 1) {
    let pal;
    if (land === 'lagoon') pal = ['#c8fbff', '#ffffff', '#a8f0f0', '#e0fdff'];
    else if (land === 'disco') pal = ['#ff9ae6', '#8ff0ff', '#ffe36b', '#ffffff', '#c6a8ff'];
    else if (land === 'sky') pal = ['#ffffff', '#ffe0f0', '#e6dcff', '#fff3b0'];
    else if (land === 'castle') pal = ['#e8dcff', '#fff3d8', '#ffd0ec', '#d0f0ff'];
    else pal = ['#d8f7b8', '#fff3b0', '#ffe0f0', '#c8f4d8'];
    const baseR = clamp(Math.min(this.W, this.H) * 0.03, 14, 30) * power * (mega ? 1.35 : 1);
    const count = mega ? 16 : 8;
    for (let i = 0; i < count; i++) {
      const ang = Math.PI * (0.9 + rnd(-0.42, 0.42));
      const sp = rnd(30, 140) * (mega ? 1.3 : 1);
      this.puffs.push({ x: x + rnd(-6, 6), y: y + rnd(-6, 6), vx: Math.cos(ang) * sp - rnd(10, 50), vy: Math.sin(ang) * sp * 0.6 - rnd(20, 60), r: baseR * rnd(0.55, 1.1), grow: rnd(18, 40), life: 0, max: rnd(0.75, 1.35), color: pick(pal), rot: rnd(-0.3, 0.3), vr: rnd(-0.6, 0.6), phase: rnd(0, 6) });
    }
    this.ring(x - 8, y - 4, baseR * 0.4, baseR * (mega ? 3.4 : 2.4), 0.5, pal[0], 5);
    // tiny rising bubbles as decoration
    for (let i = 0; i < (mega ? 5 : 3); i++) this.addBubbleBit(x - rnd(10, 70), y - rnd(0, 30), pick(pal), rnd(0.35, 0.7), rnd(7, 14));
  }

  _popBigBubbleAt(x, y) {
    const r = this.bigBubble ? this.bigBubble.r : 120;
    this.bigBubble = null;
    this.ring(x, y, r * 0.7, r * 1.7, 0.55, '#bff4ff', 8);
    this.ring(x, y, r * 0.4, r * 1.3, 0.4, '#ffffff', 4);
    for (let i = 0; i < 22; i++) {
      const a = rnd(0, Math.PI * 2), sp = rnd(140, 420);
      this.addParticle({ kind: 'dot', x: x + Math.cos(a) * r * 0.7, y: y + Math.sin(a) * r * 0.7, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, drag: 2.2, gravity: 180, life: rnd(0.5, 0.9), max: 0.9, size: rnd(4, 9), color: pick(['#c8f8ff', '#ffffff', '#ffd0f0', '#b8e6ff']) });
    }
    this.burstStars(x, y, 16, { speed: 300, size: 12, life: 1.0, palette: ['#ffffff', '#bff4ff', '#ffd0f0', '#fff3b0'] });
  }

  _onSplash(ev) {
    const x = ev.x, y = ev.y;
    const p = ev.power || 1;
    this.splashes.push({ x, y, born: this.clock, p });
    for (let i = 0; i < 16; i++) {
      const a = rnd(-0.95, 0.95);
      const sp = rnd(180, 480) * p;
      this.addParticle({ kind: 'droplet', x: x + rnd(-20, 20), y, vx: Math.sin(a) * sp, vy: -Math.cos(a) * sp, gravity: 760, life: rnd(0.7, 1.15), max: 1.15, size: rnd(4, 9), color: pick(['#c8fbff', '#ffffff', '#8fe9ff', '#b8f0ff']) });
    }
    for (let i = 0; i < 5; i++) this.addBubbleBit(x + rnd(-50, 50), y + rnd(-10, 10), pick(['#c8fbff', '#ffffff']), rnd(0.25, 0.5), rnd(8, 18));
    this.ring(x, y, 20, 150 * p, 0.6, '#ffffff', 5);
  }

  _onFish(ev) {
    const n = ev.count || 3;
    const waterY = this.H * 0.66;
    for (let i = 0; i < n; i++) {
      const dir = i % 2 === 0 ? 1 : -1;
      const x0 = this.W * (0.22 + 0.26 * i + rnd(-0.04, 0.04));
      this.later(i * 0.16, () => this.fishes.push({ x: x0, y: waterY + rnd(-10, 30), vx: dir * rnd(120, 200), vy: -rnd(330, 430), g: 720, life: 0, max: rnd(0.95, 1.2), color: pick(['#ffb36b', '#ff8fc8', '#ffe36b', '#8fe6ff', '#b8a1ff']), size: rnd(26, 38), angle: 0 }));
    }
  }

  _onStarShower(ev) {
    const n = ev.heavy ? 24 : 8;
    for (let i = 0; i < n; i++) {
      this.later(i * 0.09 + rnd(0, 0.08), () => {
        const x = rnd(0.08, 0.92) * this.W, y = rnd(-40, this.H * 0.18);
        const dir = rnd(-1, 1);
        this.spawnShootingStar(x, y, x + dir * rnd(140, 300), y + rnd(180, 340), rnd(0.8, 1.3), pick(['#fff3a8', '#ffc4ea', '#b8eaff', '#ffffff', '#c6b8ff']));
      });
    }
  }

  spawnShootingStar(x0, y0, x1, y1, dur, color) {
    const dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
    this.addParticle({ kind: 'shooting', x: x0, y: y0, vx: dx / dur, vy: dy / dur, life: dur, max: dur, size: rnd(14, 22), color, trail: [], g: 0, drag: 0, rot: 0 });
    this.later(dur * 0.92, () => {
      this.ring(x1, y1, 6, 44, 0.4, color, 4);
      this.burstStars(x1, y1, 4, { speed: 110, size: 10, life: 0.7, palette: [color, '#ffffff'] });
    });
  }

  _onCloudPuff(x, y, power = 1, start = false) {
    const r0 = clamp(Math.min(this.W, this.H) * 0.035, 16, 34) * power;
    for (let i = 0; i < 7; i++) {
      this.puffs.push({ x: x + rnd(-r0, r0) * 1.6, y: y + rnd(-6, 10), vx: (rnd(-1, 1)) * 120 * power, vy: rnd(-30, 10), r: r0 * rnd(0.7, 1.2), grow: rnd(30, 60), life: 0, max: rnd(0.5, 0.95), color: pick(['#ffffff', '#f4ecff', '#e8f6ff']), rot: 0, vr: 0, phase: rnd(0, 6), soft: true });
    }
    this.ring(x, y, r0, r0 * 3.4, 0.5, '#ffffff', 5);
    if (!start) this.burstStars(x, y - 10, 4, { speed: 120, size: 9, life: 0.7 });
  }

  _onCastleStars(ev) {
    this.spawnShootingStar(this.W * 0.78, -30, this.W * 0.34, this.H * 0.36, 1.15, '#fff3b0');
    this.later(0.55, () => this.spawnShootingStar(this.W * 0.2, this.H * 0.1, this.W * 0.64, this.H * 0.42, 1.0, '#ffd0ec'));
    this.later(1.15, () => {
      // heart constellation
      const cx = this.W * 0.7, cy = this.H * 0.24, s = clamp(Math.min(this.W, this.H) * 0.055, 28, 58);
      for (let i = 0; i < 20; i++) {
        const t = (i / 20) * Math.PI * 2;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        const x = cx + hx * s / 16, y = cy + hy * s / 16;
        this.later(i * 0.028, () => {
          this.addParticle({ kind: 'star', x, y, vx: 0, vy: -4, life: 1.9, max: 1.9, size: rnd(9, 14), color: pick(['#fff3b0', '#ffd0ec', '#ffffff']), rot: -Math.PI / 2, vr: 0.6, fadeIn: 0.2, g: 0, drag: 0 });
          this.spark(x, y, 16);
        });
      }
    });
    for (let i = 0; i < 12; i++) {
      this.later(0.4 + i * 0.12, () => {
        const x = rnd(0.1, 0.9) * this.W, y = rnd(0.08, 0.5) * this.H;
        this.addParticle({ kind: 'star', x, y, vx: rnd(-10, 10), vy: rnd(12, 34), life: 1.6, max: 1.6, size: rnd(7, 12), color: pick(['#fff3b0', '#ffd0ec', '#c6b8ff', '#ffffff']), rot: rnd(-1, 1), vr: rnd(-0.8, 0.8), fadeIn: 0.2, g: 0, drag: 0 });
      });
    }
  }

  _onFriend(ev) {
    this.ring(ev.x, ev.y, ev.size * 0.2, ev.size * 0.44, 0.4, '#ffffff', 4);
    this.burstHearts(ev.x, ev.y - ev.size * 0.08, 3);
    this.burstStars(ev.x, ev.y, 5, { speed: 130, size: 9, life: 0.7, palette: ['#ffe36b', '#8ff0ff', '#ff9ae6', '#ffffff'] });
    this.addParticle({ kind: 'note', x: ev.x + rnd(-10, 10), y: ev.y - 20, vx: rnd(-30, 30), vy: rnd(-110, -70), life: 1.0, max: 1.0, size: 15, color: '#ffe36b', rot: rnd(-0.3, 0.3) });
  }

  _onUnlock(ev) {
    const nl = this.game.layout.newLand;
    const x = nl ? nl.x : this.W * 0.8, y = nl ? nl.y : this.H * 0.15;
    this.burstStars(x, y, 20, { speed: 260, size: 13, life: 1.2, palette: ['#fff3b0', '#ffd0ec', '#8ff0ff', '#ffffff', '#c6b8ff'] });
    this.ring(x, y, 20, 150, 0.7, '#fff3b0', 6);
    this.confetti(x, y, 22, ev.land);
    this.confetti(this.game.layout.puff.cx, this.game.layout.puff.cy - 60, 18, ev.land);
  }

  _onTuck() {
    const P = this.game.layout.puff;
    this.burstStars(P.cx, P.cy - P.size * 0.2, 12, { speed: 90, size: 10, life: 1.4, palette: ['#fff3b0', '#d8c8ff', '#bfe8ff', '#ffffff'] });
    this.burstHearts(P.cx, P.cy - P.size * 0.15, 4, ['#ffd0ec', '#fff3b0']);
  }

  _onWake() {
    const P = this.game.layout.puff;
    this.ring(P.cx, P.cy - P.size * 0.1, P.size * 0.3, P.size * 1.4, 0.9, '#fff3b0', 8);
    this.ring(P.cx, P.cy - P.size * 0.1, P.size * 0.2, P.size * 1.0, 0.7, '#ffffff', 5);
    this.burstStars(P.cx, P.cy - P.size * 0.12, 26, { speed: 360, size: 14, life: 1.3, palette: ['#fff3b0', '#ffd0ec', '#8ff0ff', '#c6b8ff', '#ffffff'] });
    this.burstHearts(P.cx, P.cy - P.size * 0.12, 8);
    this.confetti(P.cx, P.cy - P.size * 0.2, 26, 'meadow');
  }

  _onArrive() {
    const P = this.game.layout.puff;
    const pal = { meadow: ['#ff86c8', '#ffe36b', '#8fe6b0', '#ffffff'], lagoon: ['#8ff2ff', '#ffffff', '#ffd36b'], sky: ['#fff3a8', '#ffc4ea', '#b8eaff', '#ffffff'], disco: ['#ff7fe0', '#7fe9ff', '#ffe36b', '#ffffff'], castle: ['#fff3b0', '#d8c8ff', '#bfe8ff', '#ffffff'] }[this.game.state.land] || CONFETTI;
    this.ring(P.cx, P.cy, P.size * 0.3, P.size * 0.9, 0.6, '#ffffff', 5);
    this.burstStars(P.cx, P.cy - P.size * 0.1, 18, { speed: 260, size: 12, life: 1.0, palette: pal });
    this.burstHearts(P.cx, P.cy - P.size * 0.2, 4);
  }

  // ================= particle / effect spawners =================
  addParticle(p) {
    const base = {
      kind: 'dot', x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 1, max: 1, size: 6, color: '#fff', rot: 0, vr: 0, fadeIn: 0, alpha: 1, shape: null, trail: null, swirl: 0,
    };
    const q = { ...base, ...p };
    if (q.max == null) q.max = q.life;
    if (this.particles.length > 620) this.particles.splice(0, 40);
    this.particles.push(q);
    return q;
  }

  burstStars(x, y, count, o = {}) {
    const palette = o.palette || ['#fff3a8', '#ffe36b', '#ffc4ea', '#ffffff', '#b8eaff', '#c6b8ff'];
    const speed = o.speed || 180, size = o.size || 11, life = o.life || 0.9;
    for (let i = 0; i < count; i++) {
      const a = rnd(0, Math.PI * 2), sp = rnd(speed * 0.35, speed);
      const bx = o.biasX != null && Math.cos(a) < 0 ? 1 : 1;
      this.addParticle({
        kind: 'star', x: x + rnd(-6, 6), y: y + rnd(-6, 6),
        vx: Math.cos(a) * sp * (o.biasX != null ? 1 + o.biasX * Math.cos(a) * 0.5 : 1), vy: Math.sin(a) * sp * 0.8 + (o.biasY != null ? o.biasY * 60 : -30),
        drag: 2.0, gravity: 90, life: life * rnd(0.7, 1.15), max: life, size: size * rnd(0.6, 1.15), color: pick(palette), rot: rnd(0, 6.28), vr: rnd(-5, 5), fadeIn: 0.04,
      });
    }
  }

  burstHearts(x, y, count, palette) {
    const pal = palette || ['#ff7fbf', '#ff9fd6', '#ffb6e3', '#ff6fa8', '#ffd0ec'];
    for (let i = 0; i < count; i++) {
      this.addParticle({
        kind: 'heart', x: x + rnd(-18, 18), y: y + rnd(-8, 8), vx: rnd(-70, 70), vy: rnd(-150, -70), drag: 1.4, gravity: -10,
        life: rnd(0.95, 1.5), max: 1.5, size: rnd(9, 16), color: pick(pal), rot: rnd(-0.3, 0.3), vr: rnd(-0.8, 0.8), fadeIn: 0.06, sway: rnd(0, 6.28), swayAmp: rnd(10, 26),
      });
    }
  }

  confetti(x, y, count, land) {
    const pal = land === 'disco' ? ['#ff6fd8', '#6fe9ff', '#ffe36b', '#b28bff', '#ffffff'] : land === 'castle' ? ['#fff3b0', '#d8c8ff', '#ffd0ec', '#bfe8ff', '#ffffff'] : CONFETTI;
    for (let i = 0; i < count; i++) {
      const a = rnd(-Math.PI, 0), sp = rnd(120, 430);
      this.addParticle({
        kind: 'confetti', x: x + rnd(-20, 20), y: y + rnd(-10, 10), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rnd(40, 150),
        gravity: 420, drag: 0.9, life: rnd(1.6, 2.8), max: 2.8, size: rnd(7, 13), color: pick(pal), rot: rnd(0, 6.28), vr: rnd(-8, 8), shape: pick(['rect', 'rect', 'circle', 'star']), sway: rnd(0, 6.28), swayAmp: rnd(12, 34),
      });
    }
  }

  spark(x, y, size = 20) {
    // drawn directly as a short-lived particle with spark sprite
    this.addParticle({ kind: 'sparkle', x, y, vx: 0, vy: 0, life: 0.35, max: 0.35, size, color: '#ffffff', fadeIn: 0.02 });
  }

  ring(x, y, r0, r1, life, color, width = 4) {
    this.rings.push({ x, y, r0, r1, life, max: life, color, width });
    if (this.rings.length > 90) this.rings.splice(0, 20);
  }

  addBubbleBit(x, y, color, life = 0.45, r = 10) {
    this.addParticle({ kind: 'bubbleBit', x, y, vx: rnd(-20, 20), vy: rnd(-80, -40), drag: 0.6, life, max: life, size: r, color, fadeIn: 0.05 });
  }

  spawnMiniRainbow(x, y, scale = 0.6, dur = 1.2) {
    // small rainbow arc drawn as particles along an arc
    const n = 6;
    for (let b = 0; b < n; b++) {
      const col = RAINBOW[b];
      const r = 2.2 * scale * Math.min(this.W, this.H) * 0.12 + b * 7 * scale + 12;
      const cx = x, cy = y + r * 0.2;
      for (let i = 0; i <= 10; i++) {
        const a = Math.PI + (i / 10) * Math.PI * 0.62;
        const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
        this.addParticle({ kind: 'dot', x: px, y: py, vx: rnd(-8, 8), vy: rnd(-24, -6), life: dur * rnd(0.7, 1.1), max: dur, size: rnd(4.5, 7) * Math.max(0.8, scale + 0.2), color: col, fadeIn: 0.15 });
      }
    }
  }

  _startParade() {
    const g = this.game;
    const S = g.layout.puff.size;
    this.parade = { start: this.clock, dur: 4.6, size: clamp(S * 0.115, 26, 56), count: 5, palette: ['peach', 'mint', 'lilac', 'pink', 'gold'] };
    this.confetti(this.W * 0.3, this.H * 0.3, 18, 'disco');
  }

  discoBurst() {
    const g = this.game;
    const P = g.layout.puff;
    for (let i = 0; i < 3; i++) {
      this.later(i * 0.25, () => {
        this.confetti(rnd(0.15, 0.85) * this.W, rnd(0.12, 0.3) * this.H, 16, 'disco');
        this.burstStars(rnd(0.2, 0.8) * this.W, rnd(0.2, 0.45) * this.H, 5, { speed: 160, size: 11, palette: ['#ff7fe0', '#7fe9ff', '#ffe36b', '#ffffff'] });
      });
    }
  }

  // ================= simulation =================
  step(dt) {
    this.clock += dt;
    const g = this.game;
    // timers
    if (this.timers.length) {
      const due = [];
      this.timers = this.timers.filter((t) => { if (t.t <= this.clock) { due.push(t); return false; } return true; });
      for (const t of due) { try { t.fn(); } catch (e) { /* ignore visual errors */ } }
    }
    // ribbons
    for (const [id, r] of this.ribbons) {
      r.age += dt * (r.ended ? 1 : 0);
      if (r.ended) {
        const surf = g.state.puff.anim && (g.state.puff.anim.type === 'surf');
        const hold = r.land === 'sky' ? 2.6 : 2.2;
        if (surf) r.age = Math.min(r.age, 1.0);
        if (r.age > hold) { r.fade += dt / 1.3; if (r.fade >= 1) this.ribbons.delete(id); }
      }
    }
    // slide ribbons
    for (let i = this.slideRibbons.length - 1; i >= 0; i--) {
      const s = this.slideRibbons[i];
      if (this.clock - s.born > s.dur + 0.5) this.slideRibbons.splice(i, 1);
    }
    for (let i = this.arcs.length - 1; i >= 0; i--) {
      if (this.clock - this.arcs[i].born > this.arcs[i].dur) this.arcs.splice(i, 1);
    }
    // big bubble auto expiry
    if (this.bigBubble && this.clock > this.bigBubble.end + 0.35) {
      const P = g.layout.puff;
      this._popBigBubbleAt(P.cx + g.state.puff.ox, P.cy + g.state.puff.oy - g.layout.puff.size * 0.16);
    }
    // surf sparks
    for (let i = this.surfSparks.length - 1; i >= 0; i--) {
      const s = this.surfSparks[i]; s.delay -= dt;
      if (s.delay <= 0) { s.life -= dt; if (s.life <= 0) { this.surfSparks.splice(i, 1); } }
    }
    // puffs
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.life += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= Math.exp(-2.0 * dt); p.vy = p.vy * Math.exp(-1.6 * dt) - (p.soft ? 0 : 16 * dt);
      p.r += p.grow * dt * (1 - p.life / p.max);
      p.rot += p.vr * dt;
      if (p.life >= p.max) this.puffs.splice(i, 1);
    }
    // rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]; r.life -= dt; if (r.life <= 0) this.rings.splice(i, 1);
    }
    // particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.vy += (p.g || 0) * dt;
      if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.swayAmp) { p.sway += dt * 3; p.x += Math.cos(p.sway) * p.swayAmp * dt; }
      p.rot += (p.vr || 0) * dt;
      if (p.kind === 'shooting') {
        p.trail.unshift({ x: p.x, y: p.y });
        if (p.trail.length > 14) p.trail.pop();
      }
    }
    // fishes
    for (let i = this.fishes.length - 1; i >= 0; i--) {
      const f = this.fishes[i]; f.life += dt; f.x += f.vx * dt; f.y += f.vy * dt; f.vy += f.g * dt; f.angle = Math.atan2(f.vy, f.vx) * 0.5;
      if (f.life >= f.max) {
        this.ring(f.x, f.y, 8, 60, 0.4, '#ffffff', 4);
        this.fishes.splice(i, 1);
      }
    }
    for (let i = this.splashes.length - 1; i >= 0; i--) if (this.clock - this.splashes[i].born > 1.2) this.splashes.splice(i, 1);
    // parade
    if (this.parade && this.clock - this.parade.start > this.parade.dur) this.parade = null;

    // ambient visual particles
    this._ambient(dt);
    // sleep drifting stars
    if (g.state.windStage === 2) {
      this.sleepFloatT -= dt;
      if (this.sleepFloatT <= 0) {
        this.sleepFloatT = rnd(0.55, 1.0);
        const P = g.layout.puff;
        this.addParticle({ kind: pick(['star', 'heart', 'bubbleBit']), x: P.cx + rnd(-P.size * 0.32, P.size * 0.32), y: P.cy - P.size * 0.12 + rnd(-10, 20), vx: rnd(-12, 12), vy: rnd(-36, -18), life: rnd(1.6, 2.4), max: 2.4, size: pick([6, 8, 10]), color: pick(['#fff3b0', '#d8c8ff', '#bfe8ff', '#ffd0ec']), rot: rnd(-1, 1), vr: rnd(-0.5, 0.5), fadeIn: 0.4, g: 0, drag: 0 });
      }
    }
  }

  _ambient(dt) {
    const g = this.game;
    this.ambientT -= dt;
    if (this.ambientT > 0) return;
    this.ambientT = rnd(0.14, 0.28);
    const land = g.state.land;
    const W = this.W, H = this.H;
    if (g.state.windStage > 0) {
      if (Math.random() < 0.5) this.addParticle({ kind: 'dot', x: rnd(0.05, 0.95) * W, y: rnd(0.06, 0.8) * H, vx: rnd(-6, 6), vy: rnd(-12, -4), life: rnd(1.6, 2.8), max: 2.8, size: rnd(1.6, 3.6), color: pick(['#fff3b0', '#ffffff', '#d8c8ff']), fadeIn: 0.5, g: 0, drag: 0 });
      return;
    }
    if (land === 'meadow') {
      if (Math.random() < 0.55) this.addParticle({ kind: 'petal', x: rnd(0, W), y: rnd(0.1, 0.55) * H, vx: rnd(8, 30), vy: rnd(14, 34), life: rnd(2.2, 3.6), max: 3.6, size: rnd(4, 8), color: pick(['#ffd0ec', '#ffffff', '#ffe6f3', '#ffe9a8']), rot: rnd(0, 6.28), vr: rnd(-1.4, 1.4), sway: rnd(0, 6), swayAmp: rnd(20, 44), fadeIn: 0.4, alpha: 0.75, g: 0, drag: 0 });
      else this.addParticle({ kind: 'sparkle', x: rnd(0, W), y: rnd(0.1, 0.7) * H, vx: 0, vy: rnd(-8, -2), life: rnd(0.8, 1.5), max: 1.5, size: rnd(10, 20), color: '#ffffff', fadeIn: 0.3 });
    } else if (land === 'lagoon') {
      if (Math.random() < 0.6) this.addParticle({ kind: 'sparkle', x: rnd(0.04, 0.96) * W, y: rnd(0.62, 0.96) * H, vx: 0, vy: -3, life: rnd(0.7, 1.3), max: 1.3, size: rnd(9, 20), color: pick(['#ffffff', '#d6fbff', '#fff3c4']), fadeIn: 0.25 });
      else this.addParticle({ kind: 'dot', x: rnd(0.05, 0.95) * W, y: rnd(0.62, 0.97) * H, vx: rnd(-6, 6), vy: rnd(-18, -8), life: rnd(1.2, 2.0), max: 2.0, size: rnd(2, 4.5), color: 'rgba(255,255,255,0.65)', fadeIn: 0.3 });
    } else if (land === 'sky') {
      if (Math.random() < 0.6) this.addParticle({ kind: 'sparkle', x: rnd(0, W), y: rnd(0.06, 0.66) * H, vx: 0, vy: rnd(-6, 2), life: rnd(0.9, 1.7), max: 1.7, size: rnd(9, 22), color: pick(['#ffffff', '#fff3c4', '#ffe0f5', '#d6f0ff']), fadeIn: 0.3 });
      else this.addParticle({ kind: 'wisp', x: rnd(0.05, 0.9) * W, y: rnd(0.2, 0.62) * H, vx: rnd(12, 34), vy: rnd(-4, 4), life: rnd(2.6, 4), max: 4, size: rnd(26, 46), color: 'rgba(255,255,255,0.5)', fadeIn: 0.6, alpha: 0.55, g: 0, drag: 0 });
    } else if (land === 'disco') {
      if (Math.random() < 0.55) this.addParticle({ kind: 'sparkle', x: rnd(0, W), y: rnd(0.08, 0.72) * H, vx: 0, vy: rnd(-8, 2), life: rnd(0.6, 1.2), max: 1.2, size: rnd(8, 18), color: pick(['#ff8fe0', '#7fe9ff', '#ffe36b', '#ffffff']), fadeIn: 0.2 });
      else this.addParticle({ kind: 'dot', x: rnd(0, W), y: rnd(0.1, 0.9) * H, vx: rnd(-14, 14), vy: rnd(-26, -6), life: rnd(1.4, 2.4), max: 2.4, size: rnd(2, 4.5), color: pick(['#ffb3ec', '#a8f0ff', '#fff0a8', '#d8c0ff']), fadeIn: 0.3, g: 0, drag: 0 });
    } else {
      // castle & sleep
      if (Math.random() < 0.55) this.addParticle({ kind: 'firefly', x: rnd(0.04, 0.96) * W, y: rnd(0.25, 0.86) * H, vx: rnd(-16, 16), vy: rnd(-14, 6), life: rnd(1.8, 3.2), max: 3.2, size: rnd(3, 6.5), color: pick(['#fff3a8', '#ffe6a0', '#d8f0ff', '#ffd0ec']), fadeIn: 0.5, alpha: 0.9, g: 0, drag: 0, sway: rnd(0, 6), swayAmp: rnd(16, 40) });
      else this.addParticle({ kind: 'star', x: rnd(0.05, 0.95) * W, y: rnd(0.06, 0.55) * H, vx: rnd(-4, 4), vy: rnd(6, 18), life: rnd(1.5, 2.6), max: 2.6, size: rnd(6, 11), color: pick(['#fff3b0', '#ffffff', '#d8c8ff']), rot: rnd(-1, 1), vr: rnd(-0.5, 0.5), fadeIn: 0.4, alpha: 0.8, g: 0, drag: 0 });
    }
  }

  // ================= drawing =================
  draw() {
    const g = this.game;
    const W = this.W, H = this.H;
    const mc = this.main.getContext('2d');
    const oc = this.overlay.getContext('2d');
    this.resetFrames();
    mc.clearRect(0, 0, W, H);
    oc.clearRect(0, 0, W, H);
    const st = g.state;

    // ---------- MAIN (under Puff): rainbow arcs, slide, ribbons ----------
    for (const a of this.arcs) this._drawRainbowArc(mc, a);
    for (const s of this.slideRibbons) this._drawSlideRibbon(mc, s);
    for (const r of this.ribbons.values()) this._drawRibbon(mc, r);

    // ---------- OVERLAY ----------
    // dusk / sleepy veil
    if (st.windStage > 0) {
      let a = 0;
      if (st.windStage === 1) a = st.windT < WIND_TUCK_AT ? smooth(st.windT / WIND_TUCK_AT) * 0.55 : 0.55 + smooth((st.windT - WIND_TUCK_AT) / (WIND_SLEEP_AT - WIND_TUCK_AT)) * 0.45;
      else a = 1;
      const al = 0.20 * a;
      const grd = oc.createLinearGradient(0, 0, 0, H);
      grd.addColorStop(0, `rgba(10,8,48,${al + 0.10 * a})`); grd.addColorStop(1, `rgba(22,12,66,${al})`);
      oc.fillStyle = grd; oc.fillRect(0, 0, W, H);
      const vg = oc.createRadialGradient(W / 2, H * 0.5, Math.min(W, H) * 0.3, W / 2, H * 0.5, Math.max(W, H) * 0.72);
      vg.addColorStop(0, 'rgba(8,6,40,0)'); vg.addColorStop(1, `rgba(8,6,40,${0.42 * a})`);
      oc.fillStyle = vg; oc.fillRect(0, 0, W, H);
    }

    // moon (castle / sleepy)
    if (st.land === 'castle' || st.windStage > 0) this._drawMoon(oc);

    // bubbles
    this._drawBubbles(oc);

    // big bubble around Puff
    if (this.bigBubble || (st.puff.anim && st.puff.anim.type === 'lift')) this._drawBigBubble(oc);

    // puffs (farts, clouds) behind particles
    this._drawPuffs(oc);

    // fishes & splashes
    this._drawFishes(oc);
    this._drawSplashes(oc);

    // sunrise orb when asleep
    if (st.windStage === 2) this._drawSunrise(oc);

    // parade
    if (this.parade) this._drawParade(oc);

    // rings
    for (const r of this.rings) {
      const t = 1 - r.life / r.max;
      const rad = lerp(r.r0, r.r1, 1 - Math.pow(1 - t, 2));
      oc.globalAlpha = Math.sin(Math.min(1, t * 1.2) * Math.PI) * 0.85;
      oc.strokeStyle = r.color; oc.lineWidth = r.width * (1 - t * 0.5); oc.lineCap = 'round';
      oc.beginPath(); oc.arc(r.x, r.y, Math.max(1, rad), 0, Math.PI * 2); oc.stroke();
    }
    oc.globalAlpha = 1;

    // particles
    this._drawParticles(oc);

    // surf sparks
    for (const s of this.surfSparks) {
      if (s.delay > 0) continue;
      const a = clamp(s.life / s.max, 0, 1);
      oc.globalAlpha = a;
      oc.fillStyle = pickc(s.x);
      oc.drawImage(this.sparkSprite, s.x - 14 * a - 6, s.y - 14 * a - 6, 28 * a + 12, 28 * a + 12);
    }
    oc.globalAlpha = 1;
  }

  _drawRainbowArc(ctx, a) {
    const t = this.clock - a.born;
    const prog = smooth(clamp(t / 1.1, 0, 1));
    const fade = t < a.dur - 1.1 ? 1 : clamp((a.dur - t) / 1.1, 0, 1);
    const cx = this.W * (0.5 + (a.variant === 1 ? 0.06 : a.variant === 2 ? -0.05 : 0));
    const cy = this.H * (0.9 + (a.variant === 2 ? -0.08 : 0));
    const R = Math.min(this.W * 0.46, this.H * 0.68) * (a.variant === 1 ? 0.9 : 1);
    const bw = Math.max(11, R * 0.052);
    ctx.save();
    ctx.globalAlpha = 0.9 * fade;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const r = R - i * bw + bw * 0.5;
      const a0 = Math.PI, a1 = Math.PI + Math.PI * prog;
      // soft halo
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = bw + 8;
      ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke();
      ctx.strokeStyle = RAINBOW[i]; ctx.lineWidth = bw - 1.5;
      ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = bw * 0.22;
      ctx.beginPath(); ctx.arc(cx, cy, r + bw * 0.2, a0, a1); ctx.stroke();
    }
    ctx.restore();
  }

  _drawSlideRibbon(ctx, s) {
    const t = this.clock - s.born;
    const prog = smooth(clamp(t / 1.0, 0, 1));
    let fade = 1;
    if (t > s.dur - 0.7) fade = clamp((s.dur + 0.5 - t) / 1.2, 0, 1);
    const bw = clamp(Math.min(this.W, this.H) * 0.034, 16, 32);
    const n = 34;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * prog;
      const q = bez(s.start, s.c1, s.c2, s.end, u);
      pts.push(q);
    }
    if (pts.length > 2) {
      ctx.save(); ctx.globalAlpha = fade;
      this._strokeRainbowPath(ctx, pts, bw, 1.0);
      ctx.restore();
    }
  }

  _drawRibbon(ctx, r) {
    if (r.pts.length < 2) return;
    const pts = r.pts.length > 70 ? resample(r.pts, 60) : r.pts;
    ctx.save();
    const fade = r.ended ? 1 - r.fade : 1;
    ctx.globalAlpha = 0.94 * clamp(fade, 0, 1);
    this._strokeRainbowPath(ctx, pts, r.width, 0.95);
    ctx.restore();
  }

  _strokeRainbowPath(ctx, pts, width, alpha = 1) {
    const n = pts.length;
    // normals
    const nrm = [];
    for (let i = 0; i < n; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
      let dx = b.x - a.x, dy = b.y - a.y; const len = Math.hypot(dx, dy) || 1;
      nrm.push({ x: -dy / len, y: dx / len });
    }
    const bands = 6, bw = width / bands;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // glow
    ctx.strokeStyle = `rgba(255,255,255,${0.22 * alpha})`; ctx.lineWidth = width + 10;
    this._tracePath(ctx, pts, 0, 0);
    ctx.stroke();
    for (let b = 0; b < bands; b++) {
      const off = (b - (bands - 1) / 2) * bw;
      ctx.strokeStyle = RAINBOW[b]; ctx.globalAlpha *= 1; ctx.lineWidth = bw + 1.2;
      this._tracePath(ctx, pts, nrm, off);
      ctx.stroke();
    }
    // light sheen
    ctx.strokeStyle = 'rgba(255,255,255,0.34)'; ctx.lineWidth = Math.max(1.5, bw * 0.28);
    this._tracePath(ctx, pts, nrm, -width * 0.3);
    ctx.stroke();
    ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
  }

  _tracePath(ctx, pts, nrm, off) {
    ctx.beginPath();
    const n = pts.length;
    const px = (i) => pts[i].x + (nrm ? nrm[i].x * off : 0);
    const py = (i) => pts[i].y + (nrm ? nrm[i].y * off : 0);
    ctx.moveTo(px(0), py(0));
    for (let i = 1; i < n - 1; i++) {
      const mx = (px(i) + px(i + 1)) / 2, my = (py(i) + py(i + 1)) / 2;
      ctx.quadraticCurveTo(px(i), py(i), mx, my);
    }
    ctx.lineTo(px(n - 1), py(n - 1));
  }

  _drawMoon(ctx) {
    const g = this.game;
    const m = g.layout.moon;
    const t = this.clock;
    const pulse = 1 + Math.sin(t * 1.6) * 0.025;
    const hint = g.state.hint.visible && g.state.hint.kind === 'moon';
    const R = m.r * pulse * (hint ? 1.05 : 1);
    ctx.save();
    // halo
    const halo = ctx.createRadialGradient(m.x, m.y, R * 0.5, m.x, m.y, R * 2.3);
    halo.addColorStop(0, 'rgba(255,243,190,0.55)'); halo.addColorStop(0.45, 'rgba(255,236,170,0.22)'); halo.addColorStop(1, 'rgba(255,236,170,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(m.x, m.y, R * 2.3, 0, Math.PI * 2); ctx.fill();
    // moon body
    const grd = ctx.createRadialGradient(m.x - R * 0.3, m.y - R * 0.35, R * 0.1, m.x, m.y, R);
    grd.addColorStop(0, '#fffbe0'); grd.addColorStop(0.6, '#ffeaa0'); grd.addColorStop(1, '#ffd06e');
    ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(m.x, m.y, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f0b64f'; ctx.lineWidth = Math.max(3, R * 0.07); ctx.stroke();
    // craters
    ctx.fillStyle = 'rgba(236,170,86,0.35)';
    ctx.beginPath(); ctx.arc(m.x - R * 0.42, m.y - R * 0.34, R * 0.16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(m.x + R * 0.44, m.y + R * 0.2, R * 0.12, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(m.x - R * 0.1, m.y + R * 0.5, R * 0.1, 0, Math.PI * 2); ctx.fill();
    // sleeping face
    ctx.strokeStyle = '#9b6a2c'; ctx.lineWidth = Math.max(2.6, R * 0.075); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(m.x - R * 0.24, m.y - R * 0.02, R * 0.17, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(m.x + R * 0.22, m.y - R * 0.04, R * 0.15, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(m.x, m.y + R * 0.22, R * 0.16, 0.12 * Math.PI, 0.88 * Math.PI); ctx.stroke();
    // blush
    ctx.fillStyle = 'rgba(255,150,150,0.4)';
    ctx.beginPath(); ctx.ellipse(m.x - R * 0.52, m.y + R * 0.18, R * 0.13, R * 0.08, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(m.x + R * 0.52, m.y + R * 0.16, R * 0.13, R * 0.08, 0, 0, Math.PI * 2); ctx.fill();
    // tiny sparkles
    const sp = [[-1.35, -0.9, 0.15], [1.25, -1.05, 0.12], [1.5, 0.65, 0.1]];
    for (let i = 0; i < sp.length; i++) {
      const [dx, dy, s] = sp[i];
      ctx.fillStyle = '#fff7d0'; ctx.globalAlpha = 0.75 + 0.25 * Math.sin(t * 2.4 + i * 1.7);
      star4(ctx, m.x + dx * R, m.y + dy * R, R * s * (1 + 0.2 * Math.sin(t * 3 + i)));
    }
    ctx.restore();
  }

  _drawBubbles(ctx) {
    const st = this.game.state;
    for (const b of st.bubbles) {
      const hue = ((b.hue % 1) + 1) % 1;
      const sprite = this.bubbleSprites[Math.floor(hue * 12) % 12];
      ctx.save();
      const wob = Math.sin(b.age * b.wobSpeed + b.phase) * 0.06;
      ctx.translate(b.x, b.y);
      ctx.rotate(wob);
      const sq = 1 + Math.sin(b.age * b.wobSpeed * 1.3 + b.phase) * 0.025;
      const r = b.r * (b.ambient && !b.special ? 1 : 1.04);
      if (b.special === 'dream') {
        // soft glow behind bubble
        const gg = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.25);
        gg.addColorStop(0, `hsla(${hue * 360},100%,86%,0.45)`); gg.addColorStop(1, 'hsla(280,100%,86%,0)');
        ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 0.96;
        drawDreamIcon(ctx, b.content, 0, 0, r * 0.62);
        ctx.globalAlpha = 0.88;
        ctx.drawImage(sprite, -r * 1.05, -r * 1.05, r * 2.1, r * 2.1);
      } else if (b.special === 'star') {
        ctx.globalAlpha = 0.7;
        ctx.fillStyle = '#fff7c8';
        star5(ctx, 0, 0, r * 0.4, r * 0.17, 5, -Math.PI / 2 + b.age * 0.2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.drawImage(sprite, -r, -r, r * 2, r * 2);
      } else {
        // very light body fill for readability on busy backgrounds
        ctx.fillStyle = 'rgba(255,255,255,0.10)';
        ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, Math.PI * 2); ctx.fill();
        ctx.drawImage(sprite, -r, -r, r * 2, r * 2);
      }
      ctx.restore();
    }
  }

  _drawBigBubble(ctx) {
    const g = this.game;
    const P = g.layout.puff;
    const x = P.cx + g.state.puff.ox, y = P.cy + g.state.puff.oy - P.size * 0.03;
    const r = this.bigBubble ? this.bigBubble.r : P.size * 0.66;
    ctx.save();
    ctx.translate(x, y);
    const grd = ctx.createRadialGradient(-r * 0.25, -r * 0.3, r * 0.1, 0, 0, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.08)'); grd.addColorStop(0.62, 'rgba(200,248,255,0.10)'); grd.addColorStop(0.86, 'rgba(190,230,255,0.30)'); grd.addColorStop(0.95, 'rgba(255,255,255,0.75)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = Math.max(4, r * 0.03); ctx.beginPath(); ctx.arc(0, 0, r * 0.96, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineCap = 'round'; ctx.lineWidth = Math.max(6, r * 0.045);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.74, Math.PI * 1.02, Math.PI * 1.32); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,190,240,0.55)'; ctx.beginPath(); ctx.arc(0, 0, r * 0.82, Math.PI * 0.25, Math.PI * 0.44); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; star4(ctx, r * 0.38, -r * 0.48, r * 0.1);
    ctx.restore();
  }

  _drawPuffs(ctx) {
    for (const p of this.puffs) {
      const t = p.life / p.max;
      const alpha = t < 0.15 ? t / 0.15 : t > 0.65 ? clamp((1 - t) / 0.35, 0, 1) : 1;
      ctx.save();
      ctx.globalAlpha = alpha * (p.soft ? 0.78 : 0.9);
      ctx.translate(p.x + Math.sin(p.phase + p.life * 5) * 6, p.y);
      ctx.rotate(p.rot);
      // layered puff: outline + fill
      ctx.fillStyle = 'rgba(90,60,150,0.22)';
      ctx.beginPath(); ctx.ellipse(0, p.r * 0.1, p.r * 1.02, p.r * 0.94, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(0, 0, p.r, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(-p.r * 0.55, p.r * 0.18, p.r * 0.66, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(p.r * 0.52, p.r * 0.22, p.r * 0.62, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = alpha * 0.65;
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath(); ctx.arc(-p.r * 0.25, -p.r * 0.3, p.r * 0.34, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  _drawFishes(ctx) {
    for (const f of this.fishes) {
      const t = f.life / f.max;
      ctx.save();
      ctx.globalAlpha = t > 0.85 ? (1 - t) / 0.15 : 1;
      ctx.translate(f.x, f.y);
      ctx.rotate(f.angle);
      const s = f.size;
      // body
      ctx.fillStyle = f.color; ctx.strokeStyle = '#4b3a8f'; ctx.lineWidth = Math.max(2.5, s * 0.09); ctx.lineJoin = 'round';
      ctx.beginPath(); ctx.ellipse(0, 0, s * 0.62, s * 0.36, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // tail
      ctx.beginPath(); ctx.moveTo(-s * 0.5, 0); ctx.lineTo(-s * 0.95, -s * 0.34); ctx.lineTo(-s * 0.82, 0); ctx.lineTo(-s * 0.95, s * 0.34); ctx.closePath(); ctx.fill(); ctx.stroke();
      // fin
      ctx.beginPath(); ctx.moveTo(-s * 0.1, -s * 0.3); ctx.lineTo(s * 0.12, -s * 0.55); ctx.lineTo(s * 0.22, -s * 0.28); ctx.closePath(); ctx.fill(); ctx.stroke();
      // eye
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * 0.3, -s * 0.06, s * 0.12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a236e'; ctx.beginPath(); ctx.arc(s * 0.33, -s * 0.06, s * 0.06, 0, Math.PI * 2); ctx.fill();
      // scales
      ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = Math.max(1.6, s * 0.06);
      ctx.beginPath(); ctx.arc(0, 0, s * 0.28, -0.9, 0.9); ctx.stroke();
      ctx.restore();
    }
  }

  _drawSplashes(ctx) {
    for (const s of this.splashes) {
      const t = (this.clock - s.born) / 1.1;
      if (t > 1) continue;
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.75;
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, 30 + t * 150 * s.p, 10 + t * 44 * s.p, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = (1 - t) * 0.4;
      ctx.strokeStyle = '#b8f6ff'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, 20 + t * 100 * s.p, 6 + t * 28 * s.p, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  _drawSunrise(ctx) {
    const g = this.game;
    const s = g.layout.sunrise;
    const st = g.state;
    const show = clamp((st.sleepT - 0.8) / 1.2, 0, 1);
    if (show <= 0) return;
    const pul = 1 + Math.sin(this.clock * 2.2) * 0.045;
    const hint = st.hint.visible && st.hint.kind === 'wake';
    const R = s.r * pul * show * (hint ? 1.08 : 1);
    ctx.save();
    ctx.globalAlpha = show;
    const halo = ctx.createRadialGradient(s.x, s.y, R * 0.3, s.x, s.y, R * 2.4);
    halo.addColorStop(0, 'rgba(255,246,180,0.85)'); halo.addColorStop(0.4, 'rgba(255,220,140,0.35)'); halo.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(s.x, s.y, R * 2.4, 0, Math.PI * 2); ctx.fill();
    // rays
    ctx.strokeStyle = 'rgba(255,238,160,0.75)'; ctx.lineWidth = Math.max(3, R * 0.09); ctx.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + this.clock * 0.18;
      ctx.beginPath(); ctx.moveTo(s.x + Math.cos(a) * R * 1.15, s.y + Math.sin(a) * R * 1.15); ctx.lineTo(s.x + Math.cos(a) * R * 1.45, s.y + Math.sin(a) * R * 1.45); ctx.stroke();
    }
    const grd = ctx.createRadialGradient(s.x - R * 0.25, s.y - R * 0.25, R * 0.1, s.x, s.y, R);
    grd.addColorStop(0, '#fffbe0'); grd.addColorStop(0.55, '#ffe37a'); grd.addColorStop(1, '#ffb84d');
    ctx.fillStyle = grd; ctx.beginPath(); ctx.arc(s.x, s.y, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f0a53f'; ctx.lineWidth = Math.max(3, R * 0.08); ctx.stroke();
    ctx.strokeStyle = '#a8641e'; ctx.lineWidth = Math.max(3, R * 0.085); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(s.x - R * 0.3, s.y - R * 0.02, R * 0.16, 1.1 * Math.PI, 1.9 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(s.x + R * 0.3, s.y - R * 0.02, R * 0.16, 1.1 * Math.PI, 1.9 * Math.PI); ctx.stroke();
    ctx.beginPath(); ctx.arc(s.x, s.y + R * 0.18, R * 0.24, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.fillStyle = 'rgba(255,130,130,0.45)';
    ctx.beginPath(); ctx.ellipse(s.x - R * 0.52, s.y + R * 0.2, R * 0.14, R * 0.08, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(s.x + R * 0.52, s.y + R * 0.2, R * 0.14, R * 0.08, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  _drawParade(ctx) {
    const p = this.parade;
    const t = this.clock - p.start;
    const W = this.W, H = this.H;
    const prog = clamp(t / p.dur, 0, 1.2);
    const pathT = (k) => {
      const u = clamp(prog - k * 0.085, 0, 1.2);
      const x = lerp(-0.12 * W, 1.12 * W, u);
      const baseY = H * 0.63;
      const y = baseY + Math.sin(u * Math.PI * 4 + k * 0.6) * H * 0.035 - Math.abs(Math.sin(t * 9 - k * 0.9)) * clamp(H * 0.022, 10, 26);
      return { x, y, u };
    };
    const colors = [
      { body: '#fff4e8', line: '#9a5238', mane: ['#ff8f6b', '#ffb85c', '#ffe07a', '#ff9ec4'] },
      { body: '#f0fffa', line: '#2f837c', mane: ['#5fe0c0', '#68d8ff', '#a5f0a0', '#c1b5ff'] },
      { body: '#f6efff', line: '#5f45b0', mane: ['#b59cff', '#ff8fe0', '#8fd8ff', '#ffe06b'] },
      { body: '#fff0f8', line: '#a24d86', mane: ['#ff7fc0', '#ffb0dd', '#ffe06b', '#b59cff'] },
      { body: '#fffbe8', line: '#96702c', mane: ['#ffd15c', '#ffa653', '#ffe9a8', '#ff9ec4'] },
    ];
    for (let k = p.count - 1; k >= 0; k--) {
      if (prog - k * 0.085 < 0 || prog - k * 0.085 > 1.08) continue;
      const q = pathT(k);
      const c = colors[k % colors.length];
      const s = p.size * (0.9 + (k === 0 ? 0.12 : 0.02));
      drawMiniUnicorn(ctx, q.x, q.y, s, c, this.clock * 9 - k * 0.9, k);
      // tiny toot puffs behind even unicorns
      if (k % 2 === 0) {
        const ph = (Math.sin(this.clock * 7 + k) + 1) / 2;
        ctx.save(); ctx.globalAlpha = 0.45 * (1 - ph);
        ctx.fillStyle = '#eaffd6';
        ctx.beginPath(); ctx.arc(q.x - s * 0.95 - ph * s * 0.5, q.y - s * 0.05 - ph * s * 0.2, s * (0.12 + ph * 0.16), 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(q.x - s * 1.2 - ph * s * 0.6, q.y - s * 0.18 - ph * s * 0.2, s * (0.1 + ph * 0.13), 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
  }

  _drawParticles(ctx) {
    for (const p of this.particles) {
      const age = p.max - p.life;
      let alpha = clamp(p.life / (p.max * 0.35), 0, 1);
      if (p.fadeIn) alpha = Math.min(alpha, clamp(age / p.fadeIn, 0, 1));
      alpha *= (p.alpha != null ? p.alpha : 1);
      if (alpha <= 0.01) continue;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      const s = p.size;
      switch (p.kind) {
        case 'star': {
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color; ctx.shadowBlur = s * 0.6;
          star5(ctx, 0, 0, s, s * 0.45, 5, -Math.PI / 2); ctx.fill();
          break;
        }
        case 'sparkle': {
          ctx.fillStyle = p.color;
          ctx.globalCompositeOperation = 'lighter';
          star4(ctx, 0, 0, s);
          ctx.rotate(Math.PI / 4); star4(ctx, 0, 0, s * 0.45);
          break;
        }
        case 'dot': {
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.arc(0, 0, s, 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'bubbleBit': {
          ctx.strokeStyle = p.color; ctx.lineWidth = Math.max(1.8, s * 0.18);
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.beginPath(); ctx.arc(0, 0, s, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.9)';
          ctx.beginPath(); ctx.arc(-s * 0.32, -s * 0.34, s * 0.18, 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'heart': {
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color; ctx.shadowBlur = s * 0.5;
          heart(ctx, 0, 0, s);
          ctx.shadowBlur = 0;
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.beginPath(); ctx.ellipse(-s * 0.35, -s * 0.32, s * 0.2, s * 0.12, -0.6, 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'note': {
          ctx.rotate(0);
          note(ctx, 0, 0, s, p.color);
          break;
        }
        case 'confetti': {
          ctx.fillStyle = p.color;
          if (p.shape === 'circle') { ctx.beginPath(); ctx.arc(0, 0, s * 0.45, 0, Math.PI * 2); ctx.fill(); }
          else if (p.shape === 'star') { star5(ctx, 0, 0, s * 0.62, s * 0.28, 5); ctx.fill(); }
          else { ctx.scale(1, 0.45 + 0.55 * Math.abs(Math.sin(p.rot * 1.3 + p.life * 9))); ctx.fillRect(-s * 0.55, -s * 0.32, s * 1.1, s * 0.64); }
          break;
        }
        case 'droplet': {
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.moveTo(0, -s * 1.15); ctx.bezierCurveTo(s * 0.9, -s * 0.1, s * 0.85, s * 0.8, 0, s * 0.8); ctx.bezierCurveTo(-s * 0.85, s * 0.8, -s * 0.9, -s * 0.1, 0, -s * 1.15); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.beginPath(); ctx.ellipse(-s * 0.25, s * 0.15, s * 0.2, s * 0.32, 0.4, 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'petal': {
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * 0.95, -s * 0.2, 0, s); ctx.quadraticCurveTo(-s * 0.95, -s * 0.2, 0, -s); ctx.fill();
          break;
        }
        case 'firefly': {
          const gl = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 4);
          gl.addColorStop(0, p.color); gl.addColorStop(0.3, p.color); gl.addColorStop(1, 'rgba(255,243,168,0)');
          ctx.fillStyle = gl; ctx.globalAlpha = alpha * (0.55 + 0.45 * Math.sin(age * 7 + p.x));
          ctx.beginPath(); ctx.arc(0, 0, s * 4, 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'wisp': {
          ctx.fillStyle = p.color;
          ctx.beginPath(); ctx.ellipse(0, 0, s * 1.8, s * 0.8, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(-s * 0.9, s * 0.2, s * 0.8, s * 0.55, 0, 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.ellipse(s * 0.9, s * 0.2, s * 0.85, s * 0.55, 0, 0, Math.PI * 2); ctx.fill();
          break;
        }
        case 'sparkle2': {
          ctx.fillStyle = p.color; star4(ctx, 0, 0, s); break;
        }
        case 'shooting': {
          const tr = p.trail || [];
          ctx.rotate(0);
          const grd = ctx.createLinearGradient(0, 0, -p.vx * 0.12, -p.vy * 0.12);
          grd.addColorStop(0, p.color); grd.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.strokeStyle = grd; ctx.lineWidth = s * 0.75; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-p.vx * 0.16, -p.vy * 0.16); ctx.stroke();
          ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = s * 0.25;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-p.vx * 0.11, -p.vy * 0.11); ctx.stroke();
          ctx.fillStyle = p.color; ctx.shadowColor = p.color; ctx.shadowBlur = s;
          star5(ctx, 0, 0, s, s * 0.45); ctx.fill();
          break;
        }
        default: {
          ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(0, 0, s, 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
    }
  }
}

function pickc(x) { return '#ffffff'; }

function bez(p0, p1, p2, p3, t) {
  const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return { x: a * p0.x + b * p1.x + c * p2.x + d * p3.x, y: a * p0.y + b * p1.y + c * p2.y + d * p3.y };
}

function resample(pts, n) {
  const lens = [0];
  for (let i = 1; i < pts.length; i++) lens.push(lens[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const total = lens[lens.length - 1] || 1;
  const out = []; let j = 0;
  for (let k = 0; k < n; k++) {
    const d = (k / (n - 1)) * total;
    while (j < pts.length - 2 && lens[j + 1] < d) j++;
    const seg = lens[j + 1] - lens[j] || 1;
    const u = clamp((d - lens[j]) / seg, 0, 1);
    out.push({ x: lerp(pts[j].x, pts[j + 1].x, u), y: lerp(pts[j].y, pts[j + 1].y, u) });
  }
  return out;
}

function drawDreamIcon(ctx, name, x, y, R) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (name === 'cookie') {
    ctx.fillStyle = '#e8b06a'; ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = R * 0.15;
    ctx.beginPath(); ctx.arc(0, 0, R * 0.82, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6b3f1d';
    [[-0.28, -0.22, 0.14], [0.24, -0.1, 0.12], [0.02, 0.3, 0.13], [-0.3, 0.28, 0.1], [0.34, 0.32, 0.09]].forEach(([a, b, c]) => { ctx.beginPath(); ctx.arc(a * R, b * R, c * R, 0, Math.PI * 2); ctx.fill(); });
  } else if (name === 'heart') {
    ctx.fillStyle = '#ff7fbf'; ctx.strokeStyle = '#b84a8e'; ctx.lineWidth = R * 0.13;
    heart(ctx, 0, 0, R * 0.82); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.beginPath(); ctx.ellipse(-R * 0.28, -R * 0.26, R * 0.16, R * 0.1, -0.6, 0, Math.PI * 2); ctx.fill();
  } else if (name === 'star') {
    ctx.fillStyle = '#ffe36b'; ctx.strokeStyle = '#c98a22'; ctx.lineWidth = R * 0.13;
    star5(ctx, 0, 0, R * 0.95, R * 0.44); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#5a3a8f'; ctx.beginPath(); ctx.arc(-R * 0.2, -R * 0.02, R * 0.075, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(R * 0.2, -R * 0.02, R * 0.075, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a3a8f'; ctx.lineWidth = R * 0.07; ctx.beginPath(); ctx.arc(0, R * 0.1, R * 0.15, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
  } else if (name === 'moon') {
    ctx.fillStyle = '#ffe9a0'; ctx.strokeStyle = '#c9953a'; ctx.lineWidth = R * 0.13;
    ctx.beginPath(); ctx.arc(-R * 0.08, 0, R * 0.82, 0.32 * Math.PI, 1.68 * Math.PI); ctx.quadraticCurveTo(-R * 0.36, 0, -R * 0.08 + Math.cos(0.32 * Math.PI) * R * 0.82, Math.sin(0.32 * Math.PI) * R * 0.82); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff6c8'; star4(ctx, R * 0.42, -R * 0.34, R * 0.2);
  } else if (name === 'unicorn') {
    // tiny chibi head
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#6b4bc2'; ctx.lineWidth = R * 0.13;
    ctx.beginPath(); ctx.ellipse(0, R * 0.08, R * 0.68, R * 0.6, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // horn
    ctx.fillStyle = '#ffd15c'; ctx.beginPath(); ctx.moveTo(R * 0.08, -R * 0.46); ctx.lineTo(R * 0.42, -R * 1.02); ctx.lineTo(R * 0.44, -R * 0.36); ctx.closePath(); ctx.fill(); ctx.stroke();
    // ear
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.moveTo(-R * 0.44, -R * 0.3); ctx.lineTo(-R * 0.56, -R * 0.84); ctx.lineTo(-R * 0.14, -R * 0.46); ctx.closePath(); ctx.fill(); ctx.stroke();
    // mane
    ['#ff7fc9', '#ffa25e', '#ffe066', '#78d8ff'].forEach((c, i) => {
      ctx.strokeStyle = c; ctx.lineWidth = R * 0.19; ctx.beginPath(); ctx.moveTo(-R * (0.06 + i * 0.02), -R * 0.55); ctx.quadraticCurveTo(-R * (0.72 + i * 0.08), -R * (0.44 - i * 0.14), -R * (0.5 + i * 0.05), R * (0.06 - i * 0.1)); ctx.stroke();
    });
    // eyes
    ctx.fillStyle = '#3a236e'; ctx.beginPath(); ctx.ellipse(-R * 0.2, R * 0.02, R * 0.1, R * 0.14, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(R * 0.26, R * 0.02, R * 0.09, R * 0.13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-R * 0.23, -R * 0.03, R * 0.04, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(R * 0.23, -R * 0.03, R * 0.036, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb0d0'; ctx.beginPath(); ctx.ellipse(-R * 0.4, R * 0.24, R * 0.14, R * 0.09, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6b4bc2'; ctx.lineWidth = R * 0.075; ctx.beginPath(); ctx.arc(R * 0.04, R * 0.28, R * 0.13, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
  } else if (name === 'crown') {
    ctx.fillStyle = '#ffe06b'; ctx.strokeStyle = '#c28a22'; ctx.lineWidth = R * 0.13;
    ctx.beginPath(); ctx.moveTo(-R * 0.74, R * 0.46); ctx.lineTo(-R * 0.8, -R * 0.42); ctx.lineTo(-R * 0.36, -R * 0.08); ctx.lineTo(0, -R * 0.78); ctx.lineTo(R * 0.36, -R * 0.08); ctx.lineTo(R * 0.8, -R * 0.42); ctx.lineTo(R * 0.74, R * 0.46); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff6fa8'; ctx.beginPath(); ctx.arc(0, R * 0.1, R * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7fd8ff'; ctx.beginPath(); ctx.arc(-R * 0.4, R * 0.18, R * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(R * 0.4, R * 0.18, R * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff6c8'; star4(ctx, 0, -R * 0.8, R * 0.16);
  }
  ctx.restore();
}

function drawMiniUnicorn(ctx, x, y, s, c, phase, k) {
  ctx.save();
  ctx.translate(x, y);
  const bob = Math.sin(phase) * s * 0.06;
  // shadow
  ctx.fillStyle = 'rgba(30,12,70,0.22)'; ctx.beginPath(); ctx.ellipse(0, s * 0.62, s * 0.72, s * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(0, bob);
  const lw = Math.max(2.2, s * 0.07);
  // tail
  ctx.lineCap = 'round';
  c.mane.forEach((col, i) => {
    ctx.strokeStyle = c.line; ctx.lineWidth = lw * 3.2;
    ctx.beginPath(); ctx.moveTo(-s * 0.55, -s * 0.08); ctx.quadraticCurveTo(-s * (0.95 + i * 0.06), -s * 0.34 + i * s * 0.06, -s * (0.86 + i * 0.05), s * (0.06 + i * 0.04)); ctx.stroke();
  });
  c.mane.forEach((col, i) => {
    ctx.strokeStyle = col; ctx.lineWidth = lw * 1.9;
    ctx.beginPath(); ctx.moveTo(-s * 0.55, -s * 0.08); ctx.quadraticCurveTo(-s * (0.95 + i * 0.06), -s * 0.34 + i * s * 0.06, -s * (0.86 + i * 0.05), s * (0.06 + i * 0.04)); ctx.stroke();
  });
  // legs
  ctx.strokeStyle = c.line; ctx.lineWidth = lw * 1.5;
  const legSwing = Math.sin(phase) * s * 0.12;
  [[-0.34, legSwing], [0.26, -legSwing]].forEach(([lx, sw]) => {
    ctx.strokeStyle = c.line; ctx.lineWidth = lw * 3.4; ctx.beginPath(); ctx.moveTo(lx * s, s * 0.24); ctx.lineTo(lx * s + sw, s * 0.6); ctx.stroke();
    ctx.strokeStyle = c.body; ctx.lineWidth = lw * 1.9; ctx.beginPath(); ctx.moveTo(lx * s, s * 0.24); ctx.lineTo(lx * s + sw, s * 0.58); ctx.stroke();
  });
  // body
  ctx.fillStyle = c.body; ctx.strokeStyle = c.line; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.ellipse(-s * 0.06, s * 0.08, s * 0.62, s * 0.44, -0.08, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // head
  ctx.beginPath(); ctx.ellipse(s * 0.48, -s * 0.26, s * 0.42, s * 0.38, 0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // muzzle
  ctx.beginPath(); ctx.ellipse(s * 0.78, -s * 0.14, s * 0.26, s * 0.2, 0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  // ear
  ctx.beginPath(); ctx.moveTo(s * 0.3, -s * 0.56); ctx.lineTo(s * 0.3, -s * 0.9); ctx.lineTo(s * 0.54, -s * 0.6); ctx.closePath(); ctx.fill(); ctx.stroke();
  // horn
  ctx.fillStyle = '#ffd15c'; ctx.strokeStyle = c.line; ctx.lineWidth = lw;
  ctx.beginPath(); ctx.moveTo(s * 0.58, -s * 0.6); ctx.lineTo(s * 0.86, -s * 1.08); ctx.lineTo(s * 0.88, -s * 0.48); ctx.closePath(); ctx.fill(); ctx.stroke();
  // mane arcs
  c.mane.forEach((col, i) => {
    ctx.strokeStyle = c.line; ctx.lineWidth = lw * 2.9;
    ctx.beginPath(); ctx.moveTo(s * 0.3, -s * 0.62); ctx.quadraticCurveTo(s * (0.04 - i * 0.03), -s * (0.72 + i * 0.05), s * (0.06 - i * 0.07), -s * (0.24 - i * 0.03)); ctx.stroke();
  });
  c.mane.forEach((col, i) => {
    ctx.strokeStyle = col; ctx.lineWidth = lw * 1.7;
    ctx.beginPath(); ctx.moveTo(s * 0.3, -s * 0.62); ctx.quadraticCurveTo(s * (0.04 - i * 0.03), -s * (0.72 + i * 0.05), s * (0.06 - i * 0.07), -s * (0.24 - i * 0.03)); ctx.stroke();
  });
  // eye + cheek + smile
  ctx.fillStyle = '#3a236e'; ctx.beginPath(); ctx.ellipse(s * 0.52, -s * 0.3, s * 0.08, s * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * 0.5, -s * 0.34, s * 0.032, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,140,180,0.5)'; ctx.beginPath(); ctx.ellipse(s * 0.44, -s * 0.12, s * 0.1, s * 0.06, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = c.line; ctx.lineWidth = lw * 0.75; ctx.beginPath(); ctx.arc(s * 0.74, -s * 0.14, s * 0.12, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  // star mark
  ctx.fillStyle = '#ffd95e'; star5(ctx, -s * 0.1, s * 0.04, s * 0.09, s * 0.04, 5); ctx.fill();
  ctx.restore();
}
