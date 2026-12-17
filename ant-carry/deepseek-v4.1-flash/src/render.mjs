import {
  WORLD, T_GEO, WALLS, ANT, PHYS, loadToWorld, loadDirToWorld, getLoadContacts, rayFreeDist,
} from "./sim.mjs";

export const TAU = Math.PI * 2;

const PAL = {
  pull: {
    abdomen: "#ffb23a", thorax: "#ffd47e", head: "#ffe5ae", outline: "#5a3408",
    leg: "#e69d3c", gloss: "rgba(255,247,224,0.7)", glow: "rgba(255,178,66,0.24)",
    arrow: "#ffd071", text: "#ffc45c", label: "Pulling",
  },
  search: {
    abdomen: "#3fb8e4", thorax: "#95e6ff", head: "#d2f5ff", outline: "#0b3a50",
    leg: "#57c3ea", gloss: "rgba(236,252,255,0.7)", glow: "rgba(92,208,255,0.16)",
    arrow: "#6fdcff", text: "#7fdcff", label: "Searching",
  },
  backoff: {
    abdomen: "#ff6a52", thorax: "#ff9d88", head: "#ffcdc1", outline: "#5a1a0f",
    leg: "#e46852", gloss: "rgba(255,237,232,0.65)", glow: "rgba(255,108,86,0.24)",
    arrow: "#ff8672", text: "#ff8b76", label: "Backing off",
  },
};

const INK = "#eef2ee";
const MUTED = "rgba(214,232,236,0.58)";
const FAINT = "rgba(214,232,236,0.32)";
const AMBER = "#ffc266";
const AMBER_SOFT = "rgba(255,194,102,0.75)";

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

function roundRect(g, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r);
  g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r);
  g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
}

function arrow(g, x0, y0, x1, y1, color, width, dashed, headLen) {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return;
  const ux = dx / len, uy = dy / len;
  const hl = Math.min(headLen, len * 0.5);
  g.save();
  g.lineCap = "round";
  g.lineJoin = "round";
  // dark under-stroke for contrast
  g.strokeStyle = "rgba(3,12,18,0.5)";
  g.lineWidth = width + 2.4;
  g.setLineDash([]);
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 - ux * hl * 0.7, y1 - uy * hl * 0.7); g.stroke();
  // colored
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = width;
  if (dashed) g.setLineDash([width * 2.2, width * 2.2]);
  g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 - ux * hl * 0.7, y1 - uy * hl * 0.7); g.stroke();
  g.setLineDash([]);
  const nx = -uy, ny = ux;
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x1 - ux * hl + nx * hl * 0.42, y1 - uy * hl + ny * hl * 0.42);
  g.lineTo(x1 - ux * hl - nx * hl * 0.42, y1 - uy * hl - ny * hl * 0.42);
  g.closePath();
  g.fill();
  g.restore();
}

function text(g, str, x, y, font, color, align = "left", spacing = "0px", baseline = "alphabetic") {
  g.save();
  g.font = font;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = baseline;
  if ("letterSpacing" in g) g.letterSpacing = spacing;
  g.fillText(str, x, y);
  g.restore();
}

function wrapText(g, str, x, y, maxW, font, color, lh, align = "left") {
  g.save();
  g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = "alphabetic";
  const words = String(str).split(" ");
  let line = "", yy = y;
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (g.measureText(test).width > maxW && line) { g.fillText(line, x, yy); line = w; yy += lh; }
    else line = test;
  }
  if (line) g.fillText(line, x, yy);
  g.restore();
  return yy + lh;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.g = canvas.getContext("2d", { alpha: false });
    this.W = 0; this.H = 0; this.dpr = 1;
    this.bg = document.createElement("canvas");
    this.loadTex = null;
    this.layout = { worldRect: { x: 0, y: 0, w: 0, h: 0, S: 1 }, film: false };
    this.trails = new Map();
    this.motes = [];
    this.lastThrough = 0;
    this.flashT = 99;
    this.flashWhich = 0;
    this.time = 0;
    this.buildLoadTexture();
    for (let i = 0; i < 64; i++) {
      this.motes.push({ a: Math.random() * TAU, d: 1.5 + Math.random() * 11, s: 0.25 + Math.random() * 0.5, p: Math.random() * TAU });
    }
  }

  // ------------------------------------------------------------------
  buildLoadTexture() {
    const size = 768;
    const c = document.createElement("canvas");
    c.width = size; c.height = size;
    const g = c.getContext("2d");
    // texture covers local x in [-1.55, 1.55], y in [-1.65, 1.0]
    const X0 = -1.55, Y1 = 1.0, EXT = 3.1;
    const k = size / EXT;
    const tx = (x) => (x - X0) * k;
    const ty = (y) => (Y1 - y) * k;
    const poly = T_GEO.poly;
    const tracePath = () => {
      g.beginPath();
      g.moveTo(tx(poly[0][0]), ty(poly[0][1]));
      for (let i = 1; i < poly.length; i++) g.lineTo(tx(poly[i][0]), ty(poly[i][1]));
      g.closePath();
    };
    // shadow-ish base
    tracePath();
    const grad = g.createLinearGradient(tx(-1.2), ty(0.6), tx(1.0), ty(-1.2));
    grad.addColorStop(0, "#f8d28c");
    grad.addColorStop(0.45, "#eeb769");
    grad.addColorStop(1, "#cf8f45");
    g.fillStyle = grad;
    g.fill();

    // grain / biscuit pores clipped inside
    g.save();
    tracePath(); g.clip();
    let seed = 1234567;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let i = 0; i < 520; i++) {
      const px = (rnd() * 3.0 - 1.45), py = rnd() * 2.5 - 1.55;
      const r = 0.006 + rnd() * 0.018;
      g.fillStyle = rnd() < 0.5 ? "rgba(120,72,24,0.16)" : "rgba(255,240,205,0.22)";
      g.beginPath(); g.ellipse(tx(px), ty(py), r * k * (0.6 + rnd()), r * k, rnd() * 3.14, 0, TAU); g.fill();
    }
    // gentle grain arcs
    g.lineWidth = k * 0.018;
    for (let i = 0; i < 26; i++) {
      const y0 = -1.6 + rnd() * 2.5;
      g.strokeStyle = `rgba(${rnd() < 0.5 ? "110,66,22" : "255,236,196"},${0.05 + rnd() * 0.07})`;
      g.beginPath();
      const x0 = -1.5 + rnd() * 1.2;
      g.moveTo(tx(x0), ty(y0));
      g.bezierCurveTo(tx(x0 + 0.8), ty(y0 + (rnd() - 0.5) * 0.25), tx(x0 + 1.7), ty(y0 + (rnd() - 0.5) * 0.25), tx(x0 + 2.9), ty(y0 + (rnd() - 0.5) * 0.2));
      g.stroke();
    }
    // inner bevel: light from top-left
    g.lineWidth = k * 0.085;
    g.strokeStyle = "rgba(92,52,16,0.38)";
    tracePath(); g.stroke();
    g.lineWidth = k * 0.03;
    g.strokeStyle = "rgba(255,244,214,0.5)";
    g.save();
    g.translate(k * 0.022, k * 0.026);
    tracePath(); g.stroke();
    g.restore();
    g.restore();

    // crisp edge
    tracePath();
    g.lineJoin = "round";
    g.lineWidth = k * 0.055;
    g.strokeStyle = "#6d4117";
    g.stroke();
    tracePath();
    g.lineWidth = k * 0.02;
    g.strokeStyle = "rgba(255,236,200,0.45)";
    g.stroke();

    // small carved center mark (COM) - subtle cross
    g.strokeStyle = "rgba(100,60,20,0.28)";
    g.lineWidth = k * 0.018;
    g.beginPath();
    g.moveTo(tx(-0.07), ty(0)); g.lineTo(tx(0.07), ty(0));
    g.moveTo(tx(0), ty(-0.07)); g.lineTo(tx(0), ty(0.07));
    g.stroke();

    this.loadTex = { canvas: c, X0, Y1, EXT };
  }

  // ------------------------------------------------------------------
  resize(W, H, dpr, film) {
    this.W = W; this.H = H; this.dpr = dpr;
    this.canvas.width = Math.round(W * dpr);
    this.canvas.height = Math.round(H * dpr);
    this.canvas.style.width = W + "px";
    this.canvas.style.height = H + "px";
    this.film = film;
    let rect;
    if (film) {
      // cinematic frame: world centred with two instrument columns
      const maxWFrac = W >= 1500 ? 0.665 : 0.78;
      const S = Math.min((W * maxWFrac) / 16, (H * 0.895) / 12);
      const w = S * 16, h = S * 12;
      rect = { x: (W - w) / 2, y: (H - h) / 2, w, h, S };
    } else {
      const narrow = W < 1240;
      const lw = narrow ? 244 : 276, rw = narrow ? 280 : 314;
      const stage = {
        x: 18 + lw + 14,
        y: 22,
        w: Math.max(360, W - (18 + lw + 14) - (18 + rw + 14)),
        h: Math.max(260, H - 44),
      };
      const S = Math.min(stage.w / 16, stage.h / 12);
      const w = S * 16, h = S * 12;
      rect = { x: stage.x + (stage.w - w) / 2, y: stage.y + (stage.h - h) / 2, w, h, S };
    }
    this.rect = rect;
    this.S = rect.S;
    this.x0 = rect.x; this.y0 = rect.y;
    this.buildStatic();
  }

  wx(x) { return this.x0 + x * this.S; }
  wy(y) { return this.y0 + (12 - (y + 6)) * this.S; }
  // world y in [-6,6] -> top at y=6
  wy2(y) { return this.y0 + (6 - y) * this.S; }
  w2s(x, y) { return { x: this.x0 + x * this.S, y: this.y0 + (6 - y) * this.S }; }
  toWorld(sx, sy) { return { x: (sx - this.x0) / this.S, y: 6 - (sy - this.y0) / this.S }; }

  // ------------------------------------------------------------------
  buildStatic() {
    const { W, H, dpr, rect, S } = this;
    this.bg.width = Math.round(W * dpr);
    this.bg.height = Math.round(H * dpr);
    const g = this.bg.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    // ---- backdrop ----
    const bgGrad = g.createLinearGradient(0, 0, W * 0.6, H);
    bgGrad.addColorStop(0, "#0a1c26");
    bgGrad.addColorStop(0.5, "#07141c");
    bgGrad.addColorStop(1, "#040c12");
    g.fillStyle = bgGrad;
    g.fillRect(0, 0, W, H);
    // ambient light pools
    const glow = g.createRadialGradient(W * 0.5, H * 0.46, 40, W * 0.5, H * 0.46, Math.max(W, H) * 0.62);
    glow.addColorStop(0, "rgba(28,78,92,0.42)");
    glow.addColorStop(0.55, "rgba(14,42,54,0.16)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);

    // film side panel backdrops
    if (this.film) {
      const panelW = rect.x - 44;
      if (panelW > 120) {
        for (const side of [0, 1]) {
          const px = side === 0 ? 28 : W - panelW - 28;
          g.save();
          const pg = g.createLinearGradient(px, 0, px + panelW, 0);
          if (side === 0) { pg.addColorStop(0, "rgba(18,44,56,0.55)"); pg.addColorStop(1, "rgba(10,26,36,0.35)"); }
          else { pg.addColorStop(0, "rgba(10,26,36,0.35)"); pg.addColorStop(1, "rgba(18,44,56,0.55)"); }
          g.fillStyle = pg;
          roundRect(g, px, 34, panelW, H - 68, 18);
          g.fill();
          g.strokeStyle = "rgba(150,205,215,0.10)";
          g.lineWidth = 1.5;
          g.stroke();
          g.restore();
        }
      }
    }

    // subtle grain
    if (!this._noise) {
      const nc = document.createElement("canvas");
      nc.width = 128; nc.height = 128;
      const ng = nc.getContext("2d");
      const img = ng.createImageData(128, 128);
      let s = 987654321;
      for (let i = 0; i < img.data.length; i += 4) {
        s = (s * 1664525 + 1013904223) >>> 0;
        const v = s & 255;
        img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 12;
      }
      ng.putImageData(img, 0, 0);
      this._noise = nc;
      this._noisePat = g.createPattern(nc, "repeat");
    }
    g.fillStyle = this._noisePat;
    g.fillRect(0, 0, W, H);

    // ---- room ----
    const rx = this.wx(0), ry = this.wy2(6), rw = 16 * S, rh = 12 * S;
    const R = 14;
    // outer glow edge
    g.save();
    g.shadowColor = "rgba(0,0,0,0.7)";
    g.shadowBlur = 40 * (S / 80);
    g.shadowOffsetY = 14 * (S / 80);
    roundRect(g, rx, ry, rw, rh, R);
    g.fillStyle = "#0e2733";
    g.fill();
    g.restore();

    g.save();
    roundRect(g, rx, ry, rw, rh, R);
    g.clip();
    // floor base
    const fg = g.createLinearGradient(rx, ry, rx + rw, ry + rh);
    fg.addColorStop(0, "#173c49");
    fg.addColorStop(0.5, "#123340");
    fg.addColorStop(1, "#0d2834");
    g.fillStyle = fg;
    g.fillRect(rx, ry, rw, rh);
    // warm pool around nest, cool pool near start
    const nx = this.wx(WORLD.nest.x), ny = this.wy2(WORLD.nest.y);
    const ngrad = g.createRadialGradient(nx, ny, 10, nx, ny, 9 * S);
    ngrad.addColorStop(0, "rgba(255,172,84,0.20)");
    ngrad.addColorStop(0.35, "rgba(255,160,74,0.08)");
    ngrad.addColorStop(1, "rgba(255,160,74,0)");
    g.fillStyle = ngrad;
    g.fillRect(rx, ry, rw, rh);
    const cg = g.createRadialGradient(this.wx(2.2), this.wy2(2.8), 10, this.wx(2.2), this.wy2(2.8), 7 * S);
    cg.addColorStop(0, "rgba(110,215,235,0.09)");
    cg.addColorStop(1, "rgba(110,215,235,0)");
    g.fillStyle = cg;
    g.fillRect(rx, ry, rw, rh);

    // one-metre lab grid
    g.lineWidth = 1;
    for (let i = 0; i <= 16; i++) {
      g.strokeStyle = i % 4 === 0 ? "rgba(170,225,235,0.075)" : "rgba(170,225,235,0.038)";
      g.beginPath(); g.moveTo(this.wx(i), ry); g.lineTo(this.wx(i), ry + rh); g.stroke();
    }
    for (let j = 0; j <= 12; j++) {
      g.strokeStyle = (j + 6) % 4 === 0 ? "rgba(170,225,235,0.075)" : "rgba(170,225,235,0.038)";
      g.beginPath(); g.moveTo(rx, this.wy2(j - 6)); g.lineTo(rx + rw, this.wy2(j - 6)); g.stroke();
    }
    // ruler ticks along inner edges
    g.strokeStyle = "rgba(190,235,242,0.16)";
    g.lineWidth = 1;
    for (let i = 0; i <= 160; i++) {
      const x = rx + (i / 160) * rw;
      const big = i % 10 === 0;
      const len = big ? (S * 0.10) : (S * 0.045);
      g.beginPath(); g.moveTo(x, ry); g.lineTo(x, ry + len); g.stroke();
      g.beginPath(); g.moveTo(x, ry + rh); g.lineTo(x, ry + rh - len); g.stroke();
    }
    for (let j = 0; j <= 120; j++) {
      const y = ry + (j / 120) * rh;
      const big = j % 10 === 0;
      const len = big ? (S * 0.10) : (S * 0.045);
      g.beginPath(); g.moveTo(rx, y); g.lineTo(rx + len, y); g.stroke();
      g.beginPath(); g.moveTo(rx + rw, y); g.lineTo(rx + rw - len, y); g.stroke();
    }

    // old haul tracks near the start
    g.strokeStyle = "rgba(6,16,22,0.34)";
    g.lineWidth = Math.max(1.5, S * 0.035);
    g.lineCap = "round";
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      const yy = WORLD.start.y + 0.16 * k - 0.16;
      g.moveTo(this.wx(0.12), this.wy2(yy + 0.05));
      g.bezierCurveTo(this.wx(0.45), this.wy2(yy - 0.06), this.wx(0.75), this.wy2(yy + 0.07), this.wx(1.0), this.wy2(yy));
      g.stroke();
    }

    // inner shadow around room edge
    g.save();
    roundRect(g, rx, ry, rw, rh, R);
    g.lineWidth = 26 * (S / 80);
    g.strokeStyle = "rgba(0,0,0,0.22)";
    g.filter = `blur(${10 * (S / 80)}px)`;
    g.stroke();
    g.restore();
    g.restore();

    // ---- walls ----
    const shadowOff = { x: 0.14 * S, y: 0.20 * S };
    for (const w of WALLS) {
      if (w.kind === "border") continue;
      const x = this.wx(w.x0), y = this.wy2(w.y1);
      const ww = (w.x1 - w.x0) * S, hh = (w.y1 - w.y0) * S;
      g.save();
      g.shadowColor = "rgba(0,0,0,0.55)";
      g.shadowBlur = 12 * (S / 80);
      g.shadowOffsetX = shadowOff.x;
      g.shadowOffsetY = shadowOff.y;
      roundRect(g, x, y, ww, hh, 3);
      g.fillStyle = "#b9c2bc";
      g.fill();
      g.restore();
    }
    for (const w of WALLS) {
      if (w.kind === "border") continue;
      const x = this.wx(w.x0), y = this.wy2(w.y1);
      const ww = (w.x1 - w.x0) * S, hh = (w.y1 - w.y0) * S;
      const wg = g.createLinearGradient(x, y, x + ww, y + hh);
      wg.addColorStop(0, "#dde3dd");
      wg.addColorStop(0.5, "#c3ccc6");
      wg.addColorStop(1, "#9eaaa5");
      roundRect(g, x, y, ww, hh, 3);
      g.fillStyle = wg;
      g.fill();
      g.strokeStyle = "rgba(20,36,42,0.75)";
      g.lineWidth = 2;
      g.stroke();
      // inner top-left highlight
      g.save();
      roundRect(g, x, y, ww, hh, 3); g.clip();
      g.strokeStyle = "rgba(255,255,255,0.45)";
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(x + 2, y + hh - 2); g.lineTo(x + 2, y + 2); g.lineTo(x + ww - 2, y + 2); g.stroke();
      g.strokeStyle = "rgba(10,25,32,0.28)";
      g.beginPath(); g.moveTo(x + ww - 2, y + 2); g.lineTo(x + ww - 2, y + hh - 2); g.lineTo(x + 2, y + hh - 2); g.stroke();
      g.restore();
    }
    // golden slit trims
    const trim = (x, y, ww, hh) => {
      g.save();
      g.shadowColor = "rgba(255,186,90,0.85)";
      g.shadowBlur = 10 * (S / 80);
      g.fillStyle = "#ffc470";
      g.fillRect(x, y, ww, hh);
      g.restore();
    };
    const A = WORLD.wallA, B = WORLD.wallB;
    const at = A.thick / 2, bt = B.thick / 2;
    const tw = Math.max(2.5, S * 0.045);
    // wall A slit jambs
    trim(this.wx(A.x - at), this.wy2(A.slitCenter + A.slitHalf) - tw, A.thick * S, tw);
    trim(this.wx(A.x - at), this.wy2(A.slitCenter - A.slitHalf), A.thick * S, tw);
    // wall B slit jambs
    trim(this.wx(B.slitCenter - B.slitHalf) - tw, this.wy2(B.y + bt), tw, B.thick * S);
    trim(this.wx(B.slitCenter + B.slitHalf), this.wy2(B.y + bt), tw, B.thick * S);

    // ---- border frame ----
    const bt2 = 0.34 * S;
    g.save();
    g.shadowColor = "rgba(0,0,0,0.5)";
    g.shadowBlur = 12;
    g.lineWidth = bt2;
    g.strokeStyle = "#7f8f93";
    roundRect(g, rx - bt2 / 2, ry - bt2 / 2, rw + bt2, rh + bt2, R + bt2 / 2);
    g.stroke();
    g.restore();
    g.save();
    g.lineWidth = bt2;
    const brd = g.createLinearGradient(rx, ry, rx + rw, ry + rh);
    brd.addColorStop(0, "#9fb0b3");
    brd.addColorStop(0.5, "#66787d");
    brd.addColorStop(1, "#3c4d53");
    g.strokeStyle = brd;
    roundRect(g, rx - bt2 / 2, ry - bt2 / 2, rw + bt2, rh + bt2, R + bt2 / 2);
    g.stroke();
    g.lineWidth = 1.5;
    g.strokeStyle = "rgba(225,245,248,0.25)";
    roundRect(g, rx + 1, ry + 1, rw - 2, rh - 2, R);
    g.stroke();
    g.restore();

    // ---- nest ----
    const nxs = this.wx(WORLD.nest.x), nys = this.wy2(WORLD.nest.y);
    const nr = 0.88 * S;
    g.save();
    // sandy mound
    const mg = g.createRadialGradient(nxs, nys, nr * 0.2, nxs, nys, nr * 1.25);
    mg.addColorStop(0, "#3a2c1e");
    mg.addColorStop(0.6, "#2a2118");
    mg.addColorStop(1, "rgba(30,24,16,0)");
    g.fillStyle = mg;
    g.beginPath(); g.arc(nxs, nys, nr * 1.3, 0, TAU); g.fill();
    // pebbles
    let ss = 42;
    const rr = () => { ss = (ss * 1664525 + 1013904223) >>> 0; return ss / 4294967296; };
    for (let i = 0; i < 26; i++) {
      const a = rr() * TAU, d = nr * (0.55 + rr() * 0.58);
      g.fillStyle = rr() < 0.5 ? "rgba(255,205,140,0.20)" : "rgba(10,8,6,0.5)";
      g.beginPath(); g.arc(nxs + Math.cos(a) * d, nys + Math.sin(a) * d, nr * (0.03 + rr() * 0.05), 0, TAU); g.fill();
    }
    // hole
    const hg = g.createRadialGradient(nxs, nys, 2, nxs, nys, nr * 0.62);
    hg.addColorStop(0, "#050302");
    hg.addColorStop(0.75, "#120b06");
    hg.addColorStop(1, "#3a2413");
    g.fillStyle = hg;
    g.beginPath(); g.ellipse(nxs, nys, nr * 0.60, nr * 0.52, 0, 0, TAU); g.fill();
    g.strokeStyle = "rgba(255,190,100,0.65)";
    g.lineWidth = Math.max(2, S * 0.035);
    g.beginPath(); g.ellipse(nxs, nys, nr * 0.60, nr * 0.52, 0, 0, TAU); g.stroke();
    g.restore();
  }

  // ------------------------------------------------------------------
  update(dtReal, sim) {
    this.time += dtReal;
    // trails for searchers
    const seen = new Set();
    for (const a of sim.ants) {
      seen.add(a.id);
      let tr = this.trails.get(a.id);
      if (!tr) { tr = { pts: [], lastT: -1 }; this.trails.set(a.id, tr); }
      if (a.mode === "grip") {
        tr.pts.length = 0;
      } else {
        const last = tr.pts[tr.pts.length - 1];
        if (!last || Math.hypot(last.x - a.x, last.y - a.y) > 0.07) {
          tr.pts.push({ x: a.x, y: a.y });
          if (tr.pts.length > 16) tr.pts.shift();
        }
      }
    }
    for (const id of [...this.trails.keys()]) if (!seen.has(id)) this.trails.delete(id);
    // motes
    for (const m of this.motes) {
      m.d -= m.s * dtReal;
      m.a += 0.03 * dtReal;
      if (m.d < 0.85) { m.d = 8 + Math.random() * 6; m.a = Math.random() * TAU; m.s = 0.25 + Math.random() * 0.5; }
    }
    // slit flash
    if (sim.through > this.lastThrough) {
      this.flashT = 0;
      this.flashWhich = sim.through;
    }
    this.lastThrough = sim.through;
    this.flashT += dtReal;
  }

  // ------------------------------------------------------------------
  draw(sim, view) {
    const g = this.g;
    const { W, H, dpr } = this;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    g.drawImage(this.bg, 0, 0, W, H);

    if (view.scent !== false) this.drawScent(g, sim, view);
    this.drawNest(g, sim, view);

    if (sim.through >= 1) this.drawSlitFlash(g, 1, view);
    if (sim.through >= 2) this.drawSlitFlash(g, 2, view);

    // contact overlay behind load
    const contacts = getLoadContacts(sim.load, 0.012);
    view.contactCount = contacts.reduce((n, c) => n + c.pts.length, 0);
    this.lastContactCount = view.contactCount;
    this.drawLoad(g, sim, view);
    if (view.analyze) this.drawXrayBack(g, sim, contacts);
    this.drawAnts(g, sim, view);
    if (view.analyze) this.drawXrayFront(g, sim, contacts);
    this.drawJam(g, sim, view);

    if (view.film) this.drawFilmHud(g, sim, view);
    if (view.intro < 1) {
      g.save();
      g.globalAlpha = 1 - smooth(view.intro);
      g.fillStyle = "#02070b";
      g.fillRect(0, 0, W, H);
      g.restore();
    }
  }

  // ------------------------------------------------------------------
  drawScent(g, sim, view) {
    const { S } = this;
    const n = this.w2s(WORLD.nest.x, WORLD.nest.y);
    const rx = this.wx(0), ry = this.wy2(6), rw = 16 * S, rh = 12 * S;
    g.save();
    roundRect(g, rx, ry, rw, rh, 14);
    g.clip();
    // soft radial wash
    const grad = g.createRadialGradient(n.x, n.y, 10, n.x, n.y, 12 * S);
    grad.addColorStop(0, "rgba(255,178,90,0.16)");
    grad.addColorStop(0.3, "rgba(255,170,84,0.07)");
    grad.addColorStop(0.65, "rgba(255,165,80,0.025)");
    grad.addColorStop(1, "rgba(255,165,80,0)");
    g.fillStyle = grad;
    g.fillRect(rx, ry, rw, rh);
    // faint contour rings (scent passes straight through walls)
    const rings = [1.45, 3.1, 4.9, 6.9, 9.1, 11.5];
    const L = 6.5;
    for (let i = 0; i < rings.length; i++) {
      const s = Math.exp(-rings[i] / L);
      const a = 0.035 + s * 0.075;
      g.strokeStyle = `rgba(255,190,112,${a.toFixed(3)})`;
      g.lineWidth = 1.4;
      g.setLineDash([2, 9]);
      g.lineDashOffset = -this.time * (6 + i * 2.2);
      g.beginPath();
      g.arc(n.x, n.y, rings[i] * S, 0, TAU);
      g.stroke();
    }
    g.setLineDash([]);
    // drifting scent motes pulled toward the nest
    g.fillStyle = "rgba(255,205,140,0.5)";
    for (const m of this.motes) {
      const x = n.x + Math.cos(m.a) * m.d * S;
      const y = n.y + Math.sin(m.a) * m.d * S;
      const tw = 0.45 + 0.4 * Math.sin(m.p + this.time * 1.7);
      const fade = clamp((m.d - 0.85) / 1.2, 0, 1) * clamp((12.5 - m.d) / 2, 0, 1);
      g.globalAlpha = 0.42 * tw * fade;
      g.beginPath(); g.arc(x, y, 1.4 * (S / 80) + 0.4, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
    g.restore();
  }

  drawNest(g, sim, view) {
    const { S } = this;
    const n = this.w2s(WORLD.nest.x, WORLD.nest.y);
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 1.6);
    const done = sim.done;
    g.save();
    g.globalCompositeOperation = "lighter";
    const R = (2.1 + 0.25 * pulse) * S * (done ? 1.25 : 1);
    const grad = g.createRadialGradient(n.x, n.y, 4, n.x, n.y, R);
    grad.addColorStop(0, `rgba(255,190,100,${0.30 + 0.10 * pulse})`);
    grad.addColorStop(0.4, `rgba(255,160,70,${0.11 + 0.04 * pulse})`);
    grad.addColorStop(1, "rgba(255,150,60,0)");
    g.fillStyle = grad;
    g.beginPath(); g.arc(n.x, n.y, R, 0, TAU); g.fill();
    g.restore();
    // pulsing ring
    g.save();
    g.strokeStyle = `rgba(255,205,130,${0.35 + 0.25 * pulse})`;
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(n.x, n.y, (0.95 + 0.10 * pulse) * S, 0, TAU);
    g.stroke();
    g.strokeStyle = `rgba(255,205,130,${0.16 * (1 - ((this.time * 0.35) % 1))})`;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(n.x, n.y, (1.0 + 1.0 * ((this.time * 0.35) % 1)) * S, 0, TAU);
    g.stroke();
    g.restore();
    if (view.film) {
      text(g, "NEST", n.x, n.y + 1.22 * S, "600 10px UbuntuMono, monospace", "rgba(255,205,140,0.6)", "center", "3px");
    }
  }

  drawSlitFlash(g, which, view) {
    const { S } = this;
    const t = view.flashAge[which];
    if (t == null) return;
    // flash lasts 2.2 s; view.flashAge holds seconds since cleared or null
    if (t < 0 || t > 2.4) return;
    const k = 1 - clamp(t / 2.4, 0, 1);
    const a = k * k;
    let cx, cy, horiz;
    if (which === 1) { cx = WORLD.wallA.x; cy = WORLD.wallA.slitCenter; horiz = false; }
    else { cx = WORLD.wallB.slitCenter; cy = WORLD.wallB.y; horiz = true; }
    const p = this.w2s(cx, cy);
    const half = (which === 1 ? WORLD.wallA.slitHalf : WORLD.wallB.slitHalf) * S;
    g.save();
    g.globalCompositeOperation = "lighter";
    const rad = (0.4 + 2.2 * (1 - k)) * S;
    const grad = g.createRadialGradient(p.x, p.y, 2, p.x, p.y, rad);
    grad.addColorStop(0, `rgba(255,214,140,${0.65 * a})`);
    grad.addColorStop(0.45, `rgba(255,180,90,${0.22 * a})`);
    grad.addColorStop(1, "rgba(255,170,80,0)");
    g.fillStyle = grad;
    g.beginPath(); g.arc(p.x, p.y, rad, 0, TAU); g.fill();
    // line through the slit
    g.strokeStyle = `rgba(255,226,170,${0.85 * a})`;
    g.lineWidth = 3 + 3 * k;
    g.shadowColor = "rgba(255,190,100,0.9)";
    g.shadowBlur = 18 * k;
    g.beginPath();
    if (horiz) { g.moveTo(p.x - half, p.y); g.lineTo(p.x + half, p.y); }
    else { g.moveTo(p.x, p.y - half); g.lineTo(p.x, p.y + half); }
    g.stroke();
    g.restore();
  }

  // ------------------------------------------------------------------
  drawLoad(g, sim, view) {
    const { S } = this;
    const L = sim.load;
    const p = this.w2s(L.x, L.y);
    const ang = -L.angle;
    const tex = this.loadTex;
    const sizePx = tex.EXT * S;
    // shadow
    g.save();
    g.translate(p.x + 0.16 * S, p.y + 0.22 * S);
    g.rotate(ang);
    g.globalAlpha = 0.5;
    g.filter = `blur(${Math.max(3, 0.10 * S)}px)`;
    g.fillStyle = "#02080c";
    const poly = T_GEO.poly;
    g.beginPath();
    g.moveTo(poly[0][0] * S, -poly[0][1] * S);
    for (let i = 1; i < poly.length; i++) g.lineTo(poly[i][0] * S, -poly[i][1] * S);
    g.closePath(); g.fill();
    g.restore();

    g.save();
    g.translate(p.x, p.y);
    g.rotate(ang);
    // texture maps local x:[-1.55,1.55] -> [-1.55S,1.55S], local y up -> screen -y
    g.drawImage(tex.canvas, tex.X0 * S, -tex.Y1 * S, tex.EXT * S, tex.EXT * S);
    g.restore();

    // subtle warm rim light around the load (helps read edges on dark floor)
    g.save();
    g.translate(p.x, p.y);
    g.rotate(ang);
    g.beginPath();
    g.moveTo(poly[0][0] * S, -poly[0][1] * S);
    for (let i = 1; i < poly.length; i++) g.lineTo(poly[i][0] * S, -poly[i][1] * S);
    g.closePath();
    g.strokeStyle = "rgba(255,226,170,0.20)";
    g.lineWidth = 5;
    g.stroke();
    g.restore();
  }

  // ------------------------------------------------------------------
  roleOf(a) {
    if (a.mode === "grip") return (a.backoffT > 0) ? "backoff" : "pull";
    return "search";
  }

  drawAntBody(g, sx, sy, angScreen, role, phase, pull) {
    const pal = PAL[role];
    const L = 0.33 * this.S;
    g.save();
    g.translate(sx, sy);
    g.rotate(angScreen);
    // glow
    if (role !== "search" || pull > 0) {
      g.globalAlpha = role === "search" ? 0.6 : 0.72;
      g.fillStyle = pal.glow;
      g.beginPath(); g.arc(0, 0, L * 0.62, 0, TAU); g.fill();
      g.globalAlpha = 1;
    }
    const lw = Math.max(1.1, L * 0.052);
    g.lineCap = "round";
    g.lineJoin = "round";
    // legs (tripod gait)
    g.strokeStyle = pal.leg;
    g.lineWidth = lw;
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const off = k * 2.05 + (side > 0 ? 0 : Math.PI);
        const sw = Math.sin(phase + off);
        const sw2 = Math.cos(phase + off);
        const hipx = (0.16 - k * 0.105) * L;
        const hipy = side * 0.075 * L;
        const kneex = hipx + (0.07 + 0.05 * sw) * L;
        const kneey = side * 0.17 * L;
        const footx = hipx + (0.12 + 0.14 * sw) * L;
        const footy = side * (0.27 + 0.05 * sw2) * L;
        g.beginPath();
        g.moveTo(hipx, hipy);
        g.lineTo(kneex, kneey);
        g.lineTo(footx, footy);
        g.stroke();
      }
    }
    const olw = Math.max(1, L * 0.04);
    // abdomen
    g.fillStyle = pal.abdomen;
    g.strokeStyle = pal.outline;
    g.lineWidth = olw;
    g.beginPath(); g.ellipse(-0.21 * L, 0, 0.27 * L, 0.175 * L, 0, 0, TAU); g.fill(); g.stroke();
    // gloss
    g.fillStyle = pal.gloss;
    g.beginPath(); g.ellipse(-0.25 * L, -0.055 * L, 0.11 * L, 0.05 * L, -0.25, 0, TAU); g.fill();
    // waist + thorax
    g.fillStyle = pal.thorax;
    g.beginPath(); g.ellipse(0.06 * L, 0, 0.155 * L, 0.115 * L, 0, 0, TAU); g.fill(); g.stroke();
    // head
    g.fillStyle = pal.head;
    g.beginPath(); g.ellipse(0.335 * L, 0, 0.115 * L, 0.105 * L, 0, 0, TAU); g.fill(); g.stroke();
    // eyes
    g.fillStyle = "rgba(8,14,18,0.85)";
    g.beginPath(); g.arc(0.37 * L, -0.055 * L, 0.022 * L, 0, TAU); g.fill();
    g.beginPath(); g.arc(0.37 * L, 0.055 * L, 0.022 * L, 0, TAU); g.fill();
    // antennae
    g.strokeStyle = pal.leg;
    g.lineWidth = Math.max(1, L * 0.036);
    const aw = Math.sin(phase * 0.7) * 0.02 * L;
    for (const side of [-1, 1]) {
      g.beginPath();
      g.moveTo(0.42 * L, side * 0.04 * L);
      g.quadraticCurveTo(0.56 * L, side * (0.10 * L) + aw, 0.64 * L, side * (0.20 * L) + aw * 2);
      g.stroke();
    }
    // mandibles
    g.lineWidth = Math.max(1, L * 0.03);
    g.beginPath();
    g.moveTo(0.44 * L, -0.03 * L); g.lineTo(0.50 * L, -0.055 * L);
    g.moveTo(0.44 * L, 0.03 * L); g.lineTo(0.50 * L, 0.055 * L);
    g.stroke();
    g.restore();
  }

  drawAnts(g, sim, view) {
    const { S } = this;
    const L = sim.load;
    // 1) search trails
    g.save();
    g.lineCap = "round";
    for (const a of sim.ants) {
      if (a.mode === "grip") continue;
      const tr = this.trails.get(a.id);
      if (!tr || tr.pts.length < 2) continue;
      for (let i = 1; i < tr.pts.length; i++) {
        const p0 = this.w2s(tr.pts[i - 1].x, tr.pts[i - 1].y);
        const p1 = this.w2s(tr.pts[i].x, tr.pts[i].y);
        g.strokeStyle = `rgba(111,220,255,${0.05 + 0.22 * (i / tr.pts.length)})`;
        g.lineWidth = 2.2 * (S / 80);
        g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke();
      }
    }
    g.restore();

    // 2) roles, arrows, bodies
    for (const a of sim.ants) {
      const role = this.roleOf(a);
      const pal = PAL[role];
      const p = this.w2s(a.x, a.y);
      const angS = -a.heading;
      // arrows first (under body)
      const dirX = a.desiredX, dirY = a.desiredY;
      const len = (role === "pull" ? (0.20 + 0.34 * clamp(a.pull, 0, 1)) : 0.32) * S;
      const dx = dirX * len, dy = -dirY * len;
      // start just ahead of the ant's head
      const sx0 = p.x + Math.cos(angS) * 0.16 * S;
      const sy0 = p.y + Math.sin(angS) * 0.16 * S;
      const arrowCol = role === "pull" ? `rgba(255,208,113,${0.42 + 0.36 * clamp(a.pull, 0, 1)})`
        : role === "backoff" ? "rgba(255,134,114,0.9)" : "rgba(111,220,255,0.82)";
      arrow(g, sx0, sy0, sx0 + dx, sy0 + dy, arrowCol, 2.2 * (S / 80), role === "search", 0.12 * S);

      // tether to rim contact for gripping ants
      if (a.mode === "grip") {
        const cw = sim.gripContactWorld(a);
        const c = this.w2s(cw.px, cw.py);
        g.save();
        g.strokeStyle = role === "pull" ? `rgba(255,216,140,${0.25 + 0.45 * clamp(a.pull, 0, 1)})` : "rgba(255,140,120,0.5)";
        g.lineWidth = 2 * (S / 80);
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(c.x, c.y); g.stroke();
        g.fillStyle = role === "pull" ? "#ffd98a" : "#ff9a86";
        g.beginPath(); g.arc(c.x, c.y, (2.6 + 1.6 * clamp(a.pull, 0, 1)) * (S / 80), 0, TAU); g.fill();
        g.restore();
      }

      const phase = a.age * (a.mode === "roam" ? 30 : 24) + a.id * 1.7;
      this.drawAntBody(g, p.x, p.y, angS, role, phase, a.pull);
    }
  }

  drawJam(g, sim, view) {
    if (!sim.jammed) return;
    const { S } = this;
    const p = this.w2s(sim.load.x, sim.load.y);
    const t = this.time;
    const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);
    g.save();
    g.strokeStyle = `rgba(255,120,96,${0.22 + 0.22 * pulse})`;
    g.lineWidth = 2.5;
    g.setLineDash([7, 8]);
    g.lineDashOffset = -t * 22;
    g.beginPath(); g.arc(p.x, p.y, (2.05 + 0.08 * pulse) * S, 0, TAU); g.stroke();
    g.restore();
  }

  // ------------------------------------------------------------------
  drawXrayBack(g, sim, contacts) {
    const { S } = this;
    // sense radius circles + free-path rays for gripping ants
    for (const a of sim.ants) {
      if (a.mode !== "grip") continue;
      const p = this.w2s(a.x, a.y);
      g.save();
      g.strokeStyle = "rgba(140,220,235,0.09)";
      g.lineWidth = 1;
      g.beginPath(); g.arc(p.x, p.y, ANT.senseRadius * S, 0, TAU); g.stroke();
      const free = rayFreeDist(a.x, a.y, a.desiredX, a.desiredY, ANT.senseRadius);
      const tx = p.x + a.desiredX * free * S;
      const ty = p.y - a.desiredY * free * S;
      g.strokeStyle = "rgba(255,214,130,0.42)";
      g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(tx, ty); g.stroke();
      if (free < ANT.senseRadius - 0.01) {
        g.fillStyle = "rgba(255,150,110,0.85)";
        g.beginPath(); g.arc(tx, ty, 3, 0, TAU); g.fill();
      }
      g.restore();
    }
  }

  drawXrayFront(g, sim, contacts) {
    const { S } = this;
    const L = sim.load;
    const p = this.w2s(L.x, L.y);
    // contacts
    if (contacts) {
      for (const c of contacts) {
        for (const q of c.pts) {
          const qs = this.w2s(q.x, q.y);
          g.save();
          g.fillStyle = "#ff7a5c";
          g.beginPath(); g.arc(qs.x, qs.y, 4, 0, TAU); g.fill();
          g.strokeStyle = "rgba(255,140,110,0.8)";
          g.lineWidth = 1.5;
          g.beginPath(); g.moveTo(qs.x, qs.y); g.lineTo(qs.x - c.nx * 20, qs.y + c.ny * 20); g.stroke();
          g.restore();
        }
      }
    }
    // total ant force on load
    let fx = 0, fy = 0;
    for (const a of sim.ants) if (a.mode === "grip") { fx += a.fx; fy += a.fy; }
    const fScale = 0.045 * S;
    arrow(g, p.x, p.y, p.x + fx * fScale, p.y - fy * fScale, "#8ef08a", 3, false, 11);
    // velocity
    arrow(g, p.x, p.y, p.x + L.vx * 1.2 * S, p.y - L.vy * 1.2 * S, "#7fd0ff", 3, true, 11);
    // COM
    g.save();
    g.strokeStyle = "rgba(255,255,255,0.85)";
    g.lineWidth = 1.5;
    g.beginPath(); g.arc(p.x, p.y, 6, 0, TAU); g.stroke();
    g.beginPath(); g.moveTo(p.x - 10, p.y); g.lineTo(p.x + 10, p.y); g.moveTo(p.x, p.y - 10); g.lineTo(p.x, p.y + 10); g.stroke();
    // outward normal line & angle arc
    g.strokeStyle = "rgba(255,220,150,0.5)";
    g.setLineDash([3, 4]);
    g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + Math.cos(-L.angle) * 1.3 * S, p.y + Math.sin(-L.angle) * 1.3 * S); g.stroke();
    g.restore();
    // small legend in corner of room (on a dark plate so walls behind it do not swallow the text)
    const rx = this.wx(0) + 14, ry = this.wy2(6) + 22;
    const legendTxt = "green net pull · blue motion · red contacts · cyan senses · gold free-path";
    g.save();
    g.font = "11px UbuntuMono, monospace";
    const legendW = Math.max(g.measureText(legendTxt).width, g.measureText("ANALYZE").width) + 22;
    g.fillStyle = "rgba(4, 16, 22, 0.66)";
    roundRect(g, rx - 10, ry - 13, legendW, 40, 7); g.fill();
    g.restore();
    text(g, "ANALYZE", rx, ry, "600 11px UbuntuMono, monospace", "rgba(180,230,240,0.72)", "left", "3px");
    text(g, legendTxt, rx, ry + 17, "11px UbuntuMono, monospace", "rgba(180,230,240,0.68)");
  }

  // ------------------------------------------------------------------
  drawFilmHud(g, sim, view) {
    const { W, H } = this;
    const rect = this.rect;
    const panelW = Math.max(170, rect.x - 44);
    const lx = 28, rx = W - panelW - 28;
    const top = Math.max(44, H * 0.061);
    const LX = lx + 26;
    const LRight = lx + panelW - 26;
    const LWidth = LRight - LX;
    const RX = rx + 28;
    const right = W - 54;
    const RWidth = right - RX;

    const counts = { pull: 0, search: 0, backoff: 0 };
    for (const a of sim.ants) counts[this.roleOf(a)]++;
    let fx = 0, fy = 0;
    for (const a of sim.ants) if (a.mode === "grip") { fx += a.fx; fy += a.fy; }
    const fmag = Math.hypot(fx, fy);
    const speed = Math.hypot(sim.load.vx, sim.load.vy);

    // ================= LEFT COLUMN =================
    let y = top + 12;
    text(g, "COLLECTIVE TRANSPORT  ·  LIVE", LX, y, "600 9.5px UbuntuMono, monospace", "rgba(150,210,220,0.55)", "left", "1.8px");
    text(g, "Ants carry a T", LX - 1, y + 46, "300 34px Ubuntu, sans-serif", "#f6eddb", "left", "0px");
    y += 66;
    text(g, "A colony, two walls, two slits.", LX, y, "12.5px Ubuntu, sans-serif", "rgba(208,228,232,0.64)");
    text(g, "No ant holds the plan.", LX, y + 17, "12.5px Ubuntu, sans-serif", "rgba(208,228,232,0.64)");

    y += 40;
    g.strokeStyle = "rgba(160,210,220,0.16)"; g.lineWidth = 1;
    g.beginPath(); g.moveTo(LX, y); g.lineTo(LRight, y); g.stroke();

    // slits progress
    y += 26;
    text(g, "SLITS CLEARED", LX, y, "600 9.5px UbuntuMono, monospace", "rgba(150,210,220,0.55)", "left", "2px");
    y += 14;
    const slitRows = [
      { n: 1, label: "Wall A · vertical slit", done: sim.through >= 1, vert: true },
      { n: 2, label: "Wall B · horizontal slit", done: sim.through >= 2, vert: false },
    ];
    for (const r of slitRows) {
      const on = r.done;
      const ix = LX + 20, iy = y + 21;
      g.save();
      g.fillStyle = on ? AMBER : "rgba(170,210,220,0.28)";
      roundRect(g, ix - 22, iy - 20, 44, 40, 9);
      g.globalAlpha = on ? 0.16 : 0.06; g.fill(); g.globalAlpha = 1;
      g.fillStyle = on ? AMBER : "rgba(185,220,228,0.5)";
      if (r.vert) {
        g.fillRect(ix - 13, iy - 13, 8, 11); g.fillRect(ix - 13, iy + 2, 8, 11);
        g.fillRect(ix + 5, iy - 13, 8, 11); g.fillRect(ix + 5, iy + 2, 8, 11);
      } else {
        g.fillRect(ix - 13, iy - 13, 11, 8); g.fillRect(ix + 2, iy - 13, 11, 8);
        g.fillRect(ix - 13, iy + 5, 11, 8); g.fillRect(ix + 2, iy + 5, 11, 8);
      }
      g.strokeStyle = on ? AMBER : "rgba(185,220,228,0.42)"; g.lineWidth = 1.5;
      g.beginPath(); g.arc(ix, iy, 20, 0, TAU); g.stroke();
      if (on) { g.fillStyle = AMBER; g.beginPath(); g.arc(ix, iy, 3, 0, TAU); g.fill(); }
      g.restore();
      text(g, `SLIT ${r.n}`, LX + 52, y + 15, "600 11.5px Ubuntu, sans-serif", on ? "#ffd083" : "rgba(224,236,239,0.8)", "left", "0.8px");
      text(g, on ? "CLEARED" : "BLOCKED", LRight, y + 15, "600 9px UbuntuMono, monospace", on ? AMBER : "rgba(186,212,219,0.4)", "right", "1.3px");
      text(g, r.label, LX + 52, y + 31, "10.5px UbuntuMono, monospace", on ? "rgba(255,208,131,0.75)" : "rgba(186,212,219,0.5)");
      y += 52;
    }

    // crowd
    y += 4;
    g.strokeStyle = "rgba(160,210,220,0.16)";
    g.beginPath(); g.moveTo(LX, y); g.lineTo(LRight, y); g.stroke();
    y += 24;
    text(g, "THE CROWD", LX, y, "600 9.5px UbuntuMono, monospace", "rgba(150,210,220,0.55)", "left", "2px");
    y += 20;
    const total = Math.max(1, sim.ants.length);
    for (const role of ["pull", "search", "backoff"]) {
      const pal = PAL[role];
      g.save();
      g.fillStyle = pal.arrow;
      g.beginPath(); g.arc(LX + 5, y + 5, 4.6, 0, TAU); g.fill();
      g.restore();
      text(g, pal.label, LX + 18, y + 9.5, "13px Ubuntu, sans-serif", "rgba(232,242,244,0.92)");
      text(g, String(counts[role]), LRight, y + 10, "600 14px UbuntuMono, monospace", pal.text, "right");
      g.fillStyle = "rgba(160,205,215,0.10)";
      roundRect(g, LX, y + 18, LWidth, 3.5, 2); g.fill();
      g.fillStyle = pal.arrow;
      roundRect(g, LX, y + 18, Math.max(2, LWidth * counts[role] / total), 3.5, 2); g.fill();
      y += 34;
    }

    // how to read
    y += 2;
    g.strokeStyle = "rgba(160,210,220,0.16)";
    g.beginPath(); g.moveTo(LX, y); g.lineTo(LRight, y); g.stroke();
    y += 24;
    text(g, "HOW TO READ IT", LX, y, "600 9.5px UbuntuMono, monospace", "rgba(150,210,220,0.55)", "left", "2px");
    y += 22;
    arrow(g, LX, y - 4, LX + 26, y - 4, "rgba(232,240,242,0.85)", 2.2, false, 8);
    y = wrapText(g, "each ant's pull direction — where it wants the load to go", LX + 36, y, LWidth - 36, "11.5px Ubuntu, sans-serif", "rgba(205,224,229,0.68)", 15) + 4;
    // scent glyph
    g.save();
    g.strokeStyle = "rgba(255,170,90,0.55)"; g.lineWidth = 1.3; g.setLineDash([2, 6]);
    g.beginPath(); g.arc(LX + 10, y - 4, 8, 0, TAU); g.stroke();
    g.setLineDash([]); g.fillStyle = "rgba(255,200,130,0.8)";
    g.beginPath(); g.arc(LX + 10, y - 4, 2.2, 0, TAU); g.fill();
    g.restore();
    y = wrapText(g, "scent strengthens toward the nest, straight through walls", LX + 36, y, LWidth - 36, "11.5px Ubuntu, sans-serif", "rgba(205,224,229,0.68)", 15) + 8;
    // arrow-down glyph
    arrow(g, LX + 10, y - 9, LX + 10, y + 1, "rgba(255,205,140,0.75)", 2, false, 6);
    y = wrapText(g, "warm motes drift up that scent gradient", LX + 36, y, LWidth - 36, "11.5px Ubuntu, sans-serif", "rgba(205,224,229,0.68)", 15);

    // ================= RIGHT COLUMN =================
    y = top + 12;
    text(g, "COLONY TELEMETRY", RX, y, "600 9.5px UbuntuMono, monospace", "rgba(150,210,220,0.55)", "left", "2px");
    y += 32;
    text(g, sim.time.toFixed(1), right, y + 14, "300 44px UbuntuMono, monospace", "#f6eddb", "right");
    text(g, "seconds", right, y + 33, "10px UbuntuMono, monospace", "rgba(186,212,219,0.5)", "right", "1.5px");
    text(g, "SEED", RX, y + 2, "9.5px UbuntuMono, monospace", "rgba(186,212,219,0.5)", "left", "1.5px");
    text(g, String(sim.seed), RX, y + 23, "600 19px UbuntuMono, monospace", "#e2ecec", "left");
    text(g, "ANTS", RX, y + 47, "9.5px UbuntuMono, monospace", "rgba(186,212,219,0.5)", "left", "1.5px");
    text(g, String(sim.ants.length), RX + 40, y + 47, "600 13px UbuntuMono, monospace", "#e2ecec", "left");
    y += 76;

    // load
    g.strokeStyle = "rgba(160,210,220,0.16)";
    g.beginPath(); g.moveTo(RX, y); g.lineTo(right, y); g.stroke();
    y += 24;
    text(g, "THE LOAD", RX, y, "600 9.5px UbuntuMono, monospace", "rgba(150,210,220,0.55)", "left", "2px");
    const dcx = RX + 42, dcy = y + 62, dr = 38;
    g.save();
    g.strokeStyle = "rgba(170,215,225,0.25)"; g.lineWidth = 1.5;
    g.beginPath(); g.arc(dcx, dcy, dr, 0, TAU); g.stroke();
    g.strokeStyle = "rgba(170,215,225,0.14)";
    for (let k = 0; k < 16; k++) {
      const a = k / 16 * TAU;
      g.beginPath();
      g.moveTo(dcx + Math.cos(a) * (dr + 2), dcy + Math.sin(a) * (dr + 2));
      g.lineTo(dcx + Math.cos(a) * (dr + (k % 4 === 0 ? 7 : 4)), dcy + Math.sin(a) * (dr + (k % 4 === 0 ? 7 : 4)));
      g.stroke();
    }
    g.translate(dcx, dcy);
    g.rotate(-sim.load.angle);
    const k2 = dr / 2.45;
    g.beginPath();
    const poly = T_GEO.poly;
    g.moveTo(poly[0][0] * k2, -poly[0][1] * k2);
    for (let i = 1; i < poly.length; i++) g.lineTo(poly[i][0] * k2, -poly[i][1] * k2);
    g.closePath();
    g.fillStyle = "#ecb569"; g.fill();
    g.strokeStyle = "#6d4117"; g.lineWidth = 1.5; g.stroke();
    g.restore();
    const tx = RX + 98;
    text(g, "SPEED", tx, y + 40, "9.5px UbuntuMono, monospace", "rgba(186,212,219,0.5)", "left", "1.5px");
    text(g, speed.toFixed(2), tx, y + 68, "600 25px UbuntuMono, monospace", "#f3ecdb", "left");
    text(g, "m/s", tx + 63, y + 68, "11px UbuntuMono, monospace", "rgba(186,212,219,0.55)", "left");
    const stateTxt = sim.done ? "THROUGH!" : sim.jammed ? "JAMMED" : "MOVING";
    const stateCol = sim.done ? "#9ff0a4" : sim.jammed ? "#ff8b76" : "rgba(208,228,232,0.72)";
    text(g, "STATE", tx, y + 90, "9.5px UbuntuMono, monospace", "rgba(186,212,219,0.5)", "left", "1.5px");
    text(g, stateTxt, tx, y + 108, "600 13px UbuntuMono, monospace", stateCol, "left", "1.2px");
    y += 128;

    // collective pull
    g.strokeStyle = "rgba(160,210,220,0.16)";
    g.beginPath(); g.moveTo(RX, y); g.lineTo(right, y); g.stroke();
    y += 24;
    text(g, "COLLECTIVE PULL", RX, y, "600 9.5px UbuntuMono, monospace", "rgba(150,210,220,0.55)", "left", "2px");
    const fcx = RX + 42, fcy = y + 60, fr = 35;
    g.save();
    g.strokeStyle = "rgba(170,215,225,0.25)"; g.lineWidth = 1.5;
    g.beginPath(); g.arc(fcx, fcy, fr, 0, TAU); g.stroke();
    g.strokeStyle = "rgba(170,215,225,0.12)";
    g.beginPath(); g.arc(fcx, fcy, fr * 0.5, 0, TAU); g.stroke();
    g.beginPath(); g.moveTo(fcx - fr, fcy); g.lineTo(fcx + fr, fcy); g.moveTo(fcx, fcy - fr); g.lineTo(fcx, fcy + fr); g.stroke();
    if (fmag > 0.05) {
      const nf = clamp(fmag / (sim.ants.length * ANT.force * 0.85), 0, 1);
      arrow(g, fcx, fcy, fcx + (fx / fmag) * fr * (0.22 + 0.78 * nf), fcy - (fy / fmag) * fr * (0.22 + 0.78 * nf), AMBER, 2.8, false, 8);
    }
    g.restore();
    text(g, "NET FORCE", tx, y + 40, "9.5px UbuntuMono, monospace", "rgba(186,212,219,0.5)", "left", "1.5px");
    text(g, fmag.toFixed(1), tx, y + 68, "600 25px UbuntuMono, monospace", "#f3ecdb", "left");
    text(g, "N", tx + 42, y + 68, "11px UbuntuMono, monospace", "rgba(186,212,219,0.55)", "left");
    text(g, `${view.contactCount ?? 0} wall contact${(view.contactCount ?? 0) === 1 ? "" : "s"}`, tx, y + 92, "11px UbuntuMono, monospace", "rgba(186,212,219,0.55)", "left", "0.4px");
    y += 112;

    // moments
    g.strokeStyle = "rgba(160,210,220,0.16)";
    g.beginPath(); g.moveTo(RX, y); g.lineTo(right, y); g.stroke();
    y += 24;
    text(g, "MOMENTS", RX, y, "600 9.5px UbuntuMono, monospace", "rgba(150,210,220,0.55)", "left", "2px");
    y += 22;
    const log = (view.log || []).slice(-6);
    for (const item of log) {
      const col = item.kind === "good" ? AMBER : item.kind === "bad" ? "#ff8b76" : "rgba(208,228,232,0.72)";
      text(g, item.t != null ? item.t.toFixed(1) + "s" : "", RX, y, "10.5px UbuntuMono, monospace", "rgba(170,200,208,0.5)");
      y = wrapText(g, item.text, RX + 40, y, RWidth - 40, "11.5px Ubuntu, sans-serif", col, 15) + 2;
      if (y > H - 90) break;
    }
    if (sim.done) {
      const fa = 0.62 + 0.38 * Math.sin(this.time * 2.4);
      text(g, "THE LOAD IS THROUGH", RX, H - top - 22, "600 9.5px UbuntuMono, monospace", `rgba(255,208,131,${fa})`, "left", "2px");
    }
  }
}
