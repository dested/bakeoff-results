// Paints the playfield from the table JSON: a procedural "motif", baked contact shadows under
// everything that stands on the board, the table's own art layers and the insert lettering.
import { Rng } from '../engine/rng.ts';
import type { Compiled } from '../engine/table.ts';
import type { ArtLayer, LampDef, ThemeDef } from '../engine/types.ts';

export const FONTS = {
  display: 'Audiowide, sans-serif',
  ui: 'Orbitron, sans-serif',
  script: 'Rajdhani, sans-serif',
};

type Ctx = CanvasRenderingContext2D;

export function rgba(hex: string, a: number): string {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? [...h].map((c) => c + c).join('') : h.slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function glowDot(g: Ctx, x: number, y: number, r: number, color: string, a: number) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, rgba(color, a));
  gr.addColorStop(1, rgba(color, 0));
  g.fillStyle = gr;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

/** a tapered, curling limb with suckers, drawn as overlapping discs */
function tentacle(g: Ctx, pts: [number, number][], r0: number, body: string, rim: string, sucker: string) {
  const [p0, p1, p2, p3] = pts;
  const at = (t: number): [number, number] => {
    const u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1],
    ];
  };
  const N = 160;
  for (const [grow, color] of [
    [2.2, rim],
    [0, body],
  ] as const) {
    g.fillStyle = color;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const [x, y] = at(t);
      g.beginPath();
      g.arc(x, y, r0 * (1 - t * 0.93) + grow, 0, Math.PI * 2);
      g.fill();
    }
  }
  for (let i = 6; i < N - 8; i += 9) {
    const t = i / N;
    const [x, y] = at(t);
    const [x2, y2] = at(t + 0.01);
    const l = Math.hypot(x2 - x, y2 - y) || 1;
    const rr = r0 * (1 - t * 0.93);
    const sx = x - ((y2 - y) / l) * rr * 0.45;
    const sy = y + ((x2 - x) / l) * rr * 0.45;
    g.strokeStyle = sucker;
    g.lineWidth = rr * 0.12;
    g.beginPath();
    g.arc(sx, sy, rr * 0.3, 0, Math.PI * 2);
    g.stroke();
  }
}

function motifAbyss(g: Ctx, W: number, H: number, th: ThemeDef, rng: Rng) {
  // light shafts from the surface
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) {
    const x = rng.range(20, W - 20);
    const gr = g.createLinearGradient(0, 0, 0, H * 0.7);
    gr.addColorStop(0, rgba('#5fdcff', rng.range(0.05, 0.11)));
    gr.addColorStop(1, rgba('#5fdcff', 0));
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x - 6, 0);
    g.lineTo(x + 10, 0);
    g.lineTo(x + rng.range(-20, 110), H * 0.75);
    g.lineTo(x + rng.range(-110, -10), H * 0.75);
    g.fill();
  }
  // soft colour clouds
  for (let i = 0; i < 26; i++) {
    const c = [th.primary, th.secondary, '#3b5bff', '#0aa38f'][(rng.next() * 4) | 0];
    glowDot(g, rng.range(0, W), rng.range(0, H), rng.range(40, 150), c, rng.range(0.03, 0.1));
  }
  // currents
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    let x = rng.range(-40, W);
    let y = rng.range(0, H);
    let a = rng.range(-0.6, 0.6);
    g.strokeStyle = rgba(i % 3 ? th.primary : '#4a7bff', rng.range(0.04, 0.13));
    g.lineWidth = rng.range(0.5, 2.2);
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 30; k++) {
      a += rng.range(-0.28, 0.3);
      x += Math.cos(a) * 9;
      y += Math.sin(a) * 9;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  g.restore();

  // the kraken, coiling up from behind the saucer
  const body = '#24104a';
  const rim = 'rgba(255,63,180,0.55)';
  const suck = 'rgba(255,170,225,0.55)';
  tentacle(g, [[240, 420], [90, 380], [20, 600], [130, 660]], 34, body, rim, suck);
  tentacle(g, [[280, 420], [440, 370], [500, 610], [360, 668]], 34, body, rim, suck);
  tentacle(g, [[215, 400], [120, 280], [60, 420], [58, 250]], 24, '#1b0d3d', 'rgba(120,90,255,0.5)', suck);
  tentacle(g, [[305, 400], [400, 280], [470, 420], [420, 232]], 24, '#1b0d3d', 'rgba(120,90,255,0.5)', suck);
  tentacle(g, [[230, 480], [150, 600], [250, 640], [90, 760]], 26, body, rim, suck);
  tentacle(g, [[292, 478], [370, 600], [230, 650], [392, 772]], 26, body, rim, suck);
  // head and eyes
  const hg = g.createRadialGradient(260, 430, 10, 260, 430, 110);
  hg.addColorStop(0, '#4a1d86');
  hg.addColorStop(0.7, '#27114f');
  hg.addColorStop(1, 'rgba(36,16,74,0)');
  g.fillStyle = hg;
  g.beginPath();
  g.ellipse(260, 420, 92, 108, 0, 0, Math.PI * 2);
  g.fill();
  for (const s of [-1, 1]) {
    const ex = 260 + s * 50;
    const ey = 422;
    glowDot(g, ex, ey, 40, th.accent, 0.55);
    g.fillStyle = th.accent;
    g.beginPath();
    g.ellipse(ex, ey, 17, 10, s * 0.42, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#12031f';
    g.beginPath();
    g.ellipse(ex, ey, 3.4, 9, s * 0.42, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath();
    g.arc(ex - 5, ey - 4, 2.2, 0, Math.PI * 2);
    g.fill();
  }

  // fish schools
  for (let s = 0; s < 7; s++) {
    const cx = rng.range(40, W - 90);
    const cy = rng.range(80, H - 200);
    const dir = rng.next() > 0.5 ? 1 : -1;
    g.fillStyle = rgba(s % 2 ? th.primary : th.accent, 0.3);
    for (let i = 0; i < 14; i++) {
      const x = cx + rng.range(-30, 30);
      const y = cy + rng.range(-18, 18);
      g.beginPath();
      g.moveTo(x + 6 * dir, y);
      g.quadraticCurveTo(x, y - 2.6, x - 4 * dir, y);
      g.lineTo(x - 7 * dir, y - 2.4);
      g.lineTo(x - 7 * dir, y + 2.4);
      g.lineTo(x - 4 * dir, y);
      g.quadraticCurveTo(x, y + 2.6, x + 6 * dir, y);
      g.fill();
    }
  }
  // coral on the lower flanks
  const branch = (x: number, y: number, a: number, len: number, w: number, color: string) => {
    if (len < 7) {
      glowDot(g, x, y, 5, color, 0.8);
      return;
    }
    const x2 = x + Math.cos(a) * len;
    const y2 = y + Math.sin(a) * len;
    g.strokeStyle = rgba(color, 0.55);
    g.lineWidth = w;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x2, y2);
    g.stroke();
    branch(x2, y2, a - rng.range(0.25, 0.7), len * 0.73, w * 0.72, color);
    branch(x2, y2, a + rng.range(0.25, 0.7), len * 0.73, w * 0.72, color);
  };
  branch(10, H - 30, -1.25, 46, 7, th.secondary);
  branch(60, H - 8, -1.7, 34, 5, '#ff7a59');
  branch(W - 52, H - 30, -1.9, 46, 7, th.primary);
  branch(W - 100, H - 8, -1.45, 34, 5, '#a77bff');

  // bubbles and plankton
  for (let i = 0; i < 90; i++) {
    const x = rng.range(0, W);
    const y = rng.range(0, H);
    const r = rng.range(1.5, 7) * (rng.next() < 0.1 ? 2 : 1);
    g.strokeStyle = 'rgba(190,240,255,0.28)';
    g.lineWidth = 0.7;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.45)';
    g.beginPath();
    g.arc(x - r * 0.35, y - r * 0.35, r * 0.2, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 900; i++) {
    const c = rng.next() < 0.8 ? th.primary : th.secondary;
    const x = rng.range(0, W);
    const y = rng.range(0, H);
    if (i % 12 === 0) glowDot(g, x, y, rng.range(4, 9), c, 0.6);
    g.fillStyle = rgba(c, rng.range(0.2, 0.8));
    g.fillRect(x, y, 0.9, 0.9);
  }
}

function motifNeon(g: Ctx, W: number, H: number, th: ThemeDef, rng: Rng) {
  const horizon = H * 0.38;
  for (let i = 0; i < 500; i++) {
    g.fillStyle = `rgba(255,255,255,${rng.range(0.1, 0.8)})`;
    g.fillRect(rng.range(0, W), rng.range(0, horizon - 40), 1.1, 1.1);
  }
  // sun
  const sx = W * 0.46;
  const sr = W * 0.3;
  glowDot(g, sx, horizon - 40, sr * 1.9, th.secondary, 0.35);
  const sg = g.createLinearGradient(0, horizon - sr, 0, horizon);
  sg.addColorStop(0, th.accent);
  sg.addColorStop(1, th.secondary);
  g.save();
  g.beginPath();
  g.arc(sx, horizon - 20, sr, 0, Math.PI * 2);
  g.clip();
  g.fillStyle = sg;
  let y = horizon - 20 - sr;
  let band = 16;
  while (y < horizon) {
    g.fillRect(sx - sr, y, sr * 2, band);
    y += band + Math.max(1.5, (16 - band) * 0.55);
    band *= 0.88;
    if (band < 3) band = 3;
  }
  g.restore();
  // city
  for (let x = 0; x < W; ) {
    const w = rng.range(18, 42);
    const h = rng.range(30, 130);
    g.fillStyle = '#0a0418';
    g.fillRect(x, horizon - h, w, h);
    g.strokeStyle = rgba(th.primary, 0.7);
    g.lineWidth = 1;
    g.strokeRect(x, horizon - h, w, h);
    g.fillStyle = rgba(th.accent, 0.55);
    for (let wy = horizon - h + 6; wy < horizon - 6; wy += 9)
      for (let wx = x + 4; wx < x + w - 5; wx += 8) if (rng.next() < 0.35) g.fillRect(wx, wy, 3, 4);
    x += w + 2;
  }
  // grid floor
  const fl = g.createLinearGradient(0, horizon, 0, H);
  fl.addColorStop(0, '#2a0748');
  fl.addColorStop(1, th.bg);
  g.fillStyle = fl;
  g.fillRect(0, horizon, W, H - horizon);
  g.strokeStyle = rgba(th.primary, 0.55);
  g.lineWidth = 1.3;
  for (let i = -14; i <= 14; i++) {
    g.beginPath();
    g.moveTo(W / 2 + i * 16, horizon);
    g.lineTo(W / 2 + i * 110, H);
    g.stroke();
  }
  for (let d = 6; horizon + d < H; d *= 1.24) {
    g.beginPath();
    g.moveTo(0, horizon + d);
    g.lineTo(W, horizon + d);
    g.stroke();
  }
  g.strokeStyle = rgba(th.secondary, 0.9);
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(0, horizon);
  g.lineTo(W, horizon);
  g.stroke();
}

function motifSpace(g: Ctx, W: number, H: number, th: ThemeDef, rng: Rng) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 70; i++) {
    const t = rng.next();
    const x = W * (0.1 + 0.8 * t) + rng.range(-90, 90);
    const y = H * (0.85 - 0.7 * t) + rng.range(-90, 90);
    glowDot(g, x, y, rng.range(30, 120), [th.primary, th.secondary, th.accent][(rng.next() * 3) | 0], 0.07);
  }
  g.restore();
  for (let i = 0; i < 1400; i++) {
    const x = rng.range(0, W);
    const y = rng.range(0, H);
    g.fillStyle = `rgba(255,255,255,${rng.range(0.15, 0.9)})`;
    g.fillRect(x, y, rng.next() < 0.03 ? 2 : 0.9, 0.9);
    if (i % 90 === 0) glowDot(g, x, y, 10, '#ffffff', 0.5);
  }
  for (let i = 0; i < 4; i++) {
    g.strokeStyle = rgba(th.primary, 0.25);
    g.lineWidth = 1;
    g.beginPath();
    g.ellipse(W / 2, H * 0.6, 90 + i * 55, (90 + i * 55) * 0.45, -0.3, 0, Math.PI * 2);
    g.stroke();
  }
}

function motifFoundry(g: Ctx, W: number, H: number, th: ThemeDef, rng: Rng) {
  for (let i = 0; i < 14; i++) {
    const x = rng.range(0, W);
    const y = rng.range(0, H);
    const r = rng.range(30, 110);
    const teeth = Math.round(r / 6);
    g.strokeStyle = rgba(i % 2 ? th.accent : th.primary, 0.18);
    g.lineWidth = 3;
    g.beginPath();
    for (let k = 0; k <= teeth * 4; k++) {
      const a = (k / (teeth * 4)) * Math.PI * 2;
      const rr = k % 4 < 2 ? r : r * 0.88;
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.stroke();
    g.beginPath();
    g.arc(x, y, r * 0.35, 0, Math.PI * 2);
    g.stroke();
  }
  for (let i = 0; i < 40; i++) glowDot(g, rng.range(0, W), rng.range(H * 0.6, H), rng.range(10, 60), th.secondary, 0.14);
}

function shape(g: Ctx, s: LampDef['shape'], r: number) {
  g.beginPath();
  switch (s) {
    case 'arrow':
      g.moveTo(r, 0);
      g.lineTo(0, -r * 0.72);
      g.lineTo(0, -r * 0.3);
      g.lineTo(-r * 0.9, -r * 0.3);
      g.lineTo(-r * 0.9, r * 0.3);
      g.lineTo(0, r * 0.3);
      g.lineTo(0, r * 0.72);
      g.closePath();
      break;
    case 'triangle':
      g.moveTo(r, 0);
      g.lineTo(-r * 0.6, -r * 0.8);
      g.lineTo(-r * 0.6, r * 0.8);
      g.closePath();
      break;
    case 'diamond':
      g.moveTo(r, 0);
      g.lineTo(0, -r);
      g.lineTo(-r, 0);
      g.lineTo(0, r);
      g.closePath();
      break;
    case 'rect':
      g.roundRect(-r * 1.6, -r * 0.7, r * 3.2, r * 1.4, r * 0.4);
      break;
    case 'star':
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const rr = i % 2 ? r * 0.45 : r;
        g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      g.closePath();
      break;
    default:
      g.arc(0, 0, r, 0, Math.PI * 2);
  }
}

export function lampOutline(shapeName: LampDef['shape'], r: number): [number, number][] {
  const pts: [number, number][] = [];
  const poly = (list: [number, number][]) => list.forEach((p) => pts.push([p[0] * r, p[1] * r]));
  switch (shapeName) {
    case 'arrow':
      poly([[1, 0], [0, -0.72], [0, -0.3], [-0.9, -0.3], [-0.9, 0.3], [0, 0.3], [0, 0.72]]);
      break;
    case 'triangle':
      poly([[1, 0], [-0.6, -0.8], [-0.6, 0.8]]);
      break;
    case 'diamond':
      poly([[1, 0], [0, -1], [-1, 0], [0, 1]]);
      break;
    case 'rect':
      poly([[-1.6, -0.7], [1.6, -0.7], [1.6, 0.7], [-1.6, 0.7]]);
      break;
    case 'star':
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
        const rr = i % 2 ? r * 0.45 : r;
        pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
      }
      break;
    default:
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * Math.PI * 2;
        pts.push([Math.cos(a) * r, Math.sin(a) * r]);
      }
  }
  return pts;
}

function drawLayer(g: Ctx, l: ArtLayer, scale: number) {
  g.save();
  g.globalAlpha = l.alpha ?? 1;
  const glow = (color: string | undefined) => {
    if (l.glow && color) {
      g.shadowColor = color;
      g.shadowBlur = l.glow * scale;
    }
  };
  if (l.type === 'circle') {
    g.beginPath();
    g.arc(l.at[0], l.at[1], l.r, 0, Math.PI * 2);
    if (l.fill) {
      glow(l.fill);
      g.fillStyle = l.fill;
      g.fill();
    }
    if (l.stroke) {
      glow(l.stroke);
      g.strokeStyle = l.stroke;
      g.lineWidth = l.width ?? 1;
      g.stroke();
    }
  } else if (l.type === 'path') {
    const p = new Path2D(l.d);
    if (l.fill) {
      glow(l.fill);
      g.fillStyle = l.fill;
      g.fill(p);
    }
    if (l.stroke) {
      glow(l.stroke);
      g.strokeStyle = l.stroke;
      g.lineWidth = l.width ?? 1;
      g.stroke(p);
    }
  } else if (l.type === 'line') {
    g.beginPath();
    l.points.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
    glow(l.stroke);
    g.strokeStyle = l.stroke;
    g.lineWidth = l.width ?? 2;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.stroke();
  } else if (l.type === 'text') {
    g.translate(l.at[0], l.at[1]);
    g.rotate(((l.angle ?? 0) * Math.PI) / 180);
    g.font = `700 ${l.size ?? 16}px ${FONTS[l.font ?? 'ui']}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.letterSpacing = `${l.spacing ?? 0}px`;
    g.fillStyle = l.fill ?? '#fff';
    glow(l.fill ?? '#ffffff');
    g.fillText(l.text, (l.spacing ?? 0) / 2, 0);
  }
  g.restore();
}

export function paintPlayfield(t: Compiled, scale: number): HTMLCanvasElement {
  const th = t.def.theme;
  const W = t.w;
  const H = t.h;
  const cv = document.createElement('canvas');
  cv.width = Math.round(W * scale);
  cv.height = Math.round(H * scale);
  const g = cv.getContext('2d')!;
  g.scale(scale, scale);
  const rng = new Rng(th.seed ?? 1);
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, th.bg2);
  bg.addColorStop(0.75, th.bg);
  bg.addColorStop(1, th.bg);
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  if (th.motif === 'abyss') motifAbyss(g, W, H, th, rng);
  else if (th.motif === 'neon') motifNeon(g, W, H, th, rng);
  else if (th.motif === 'space') motifSpace(g, W, H, th, rng);
  else if (th.motif === 'foundry') motifFoundry(g, W, H, th, rng);

  // keep the middle of the board calm enough to follow the ball
  const calm = g.createRadialGradient(W / 2, H * 0.7, 40, W / 2, H * 0.7, 300);
  calm.addColorStop(0, rgba(th.bg, 0.45));
  calm.addColorStop(1, rgba(th.bg, 0));
  g.fillStyle = calm;
  g.fillRect(0, 0, W, H);

  for (const l of t.def.art ?? []) drawLayer(g, l, scale);

  // inserts: the dark, unlit lens and its name
  for (const l of t.def.lamps ?? []) {
    const r = l.size ?? 14;
    const color = l.color ?? th.primary;
    g.save();
    g.translate(l.at[0], l.at[1]);
    g.rotate(((l.angle ?? 0) * Math.PI) / 180);
    shape(g, l.shape, r);
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.fill();
    g.fillStyle = rgba(color, 0.2);
    g.fill();
    g.strokeStyle = 'rgba(225,245,255,0.75)';
    g.lineWidth = 1.3;
    g.stroke();
    g.restore();
    if (l.label) {
      g.save();
      g.font = `700 8.5px ${FONTS.ui}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = '#eafcff';
      g.shadowColor = '#000';
      g.shadowBlur = 3 * scale;
      const dy = l.shape === 'arrow' ? r + 12 : (l.shape === 'rect' ? r * 0.7 : r) + 9;
      g.fillText(l.label, l.at[0], l.at[1] + dy);
      g.restore();
    }
  }
  // rollover slots
  for (const r of t.rollovers) {
    g.fillStyle = 'rgba(0,0,0,0.7)';
    g.beginPath();
    g.roundRect(r.at[0] - 4, r.at[1] - 15, 8, 30, 4);
    g.fill();
    g.strokeStyle = 'rgba(220,240,255,0.55)';
    g.lineWidth = 1.2;
    g.stroke();
  }
  // shooter lane
  const px = t.def.plunger.at[0];
  const lane = g.createLinearGradient(px - 22, 0, px + 22, 0);
  lane.addColorStop(0, 'rgba(0,0,0,0.75)');
  lane.addColorStop(0.5, 'rgba(20,30,50,0.75)');
  lane.addColorStop(1, 'rgba(0,0,0,0.75)');
  g.fillStyle = lane;
  g.fillRect(px - 19, H * 0.3, 38, H * 0.7);
  g.fillStyle = rgba(th.primary, 0.55);
  for (let y = H * 0.4; y < H - 130; y += 46) {
    g.beginPath();
    g.moveTo(px - 9, y + 9);
    g.lineTo(px, y);
    g.lineTo(px + 9, y + 9);
    g.lineTo(px, y + 5);
    g.fill();
  }

  // baked contact shadows: what sells that things are standing on the wood
  const shadow = (draw: () => void, blur: number, a: number) => {
    g.save();
    g.shadowColor = `rgba(0,0,0,${a})`;
    g.shadowBlur = blur * scale;
    g.shadowOffsetX = 2000 * scale;
    g.translate(-2000, 3);
    g.strokeStyle = '#000';
    g.fillStyle = '#000';
    draw();
    g.restore();
  };
  for (const w of t.walls) {
    shadow(
      () => {
        g.lineWidth = w.thickness * 2 + 3;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.beginPath();
        w.pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
        if (w.closed) g.closePath();
        g.stroke();
      },
      9,
      0.85,
    );
  }
  const disc = (x: number, y: number, r: number, a: number) =>
    shadow(
      () => {
        g.beginPath();
        g.arc(x, y, r, 0, Math.PI * 2);
        g.fill();
      },
      14,
      a,
    );
  for (const p of t.posts) disc(p.at[0], p.at[1], p.r + 3, 0.8);
  for (const b of t.bumpers) disc(b.at[0], b.at[1], (b.r ?? 28) + 5, 0.9);
  for (const s of t.slings)
    shadow(
      () => {
        g.beginPath();
        s.points.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));
        g.closePath();
        g.fill();
      },
      16,
      0.8,
    );
  for (const s of t.saucers) {
    const r = s.r ?? 17;
    const hole = g.createRadialGradient(s.at[0], s.at[1], 2, s.at[0], s.at[1], r + 4);
    hole.addColorStop(0, '#000');
    hole.addColorStop(0.75, '#08040f');
    hole.addColorStop(1, 'rgba(0,0,0,0.2)');
    g.fillStyle = hole;
    g.beginPath();
    g.arc(s.at[0], s.at[1], r + 3, 0, Math.PI * 2);
    g.fill();
  }
  return cv;
}
