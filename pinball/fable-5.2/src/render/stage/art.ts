// Canvas artwork for the cabinet: default backglass and side art, the decal atlas, small labels.
import * as THREE from 'three';
import { rng } from './shared.ts';

export interface ArtColors { base: string; primary: string; secondary: string; accent: string; cabinet: string; gi: string }
type Ctx = CanvasRenderingContext2D;

export function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  return [c, c.getContext('2d', { willReadFrequently: true })!];
}
export const mix = (a: string, b: string, t: number) => {
  const x = new THREE.Color(a), y = new THREE.Color(b);
  x.convertLinearToSRGB(); y.convertLinearToSRGB();
  x.lerp(y, t);
  return `rgb(${Math.round(x.r * 255)},${Math.round(x.g * 255)},${Math.round(x.b * 255)})`;
};

function cover(g: Ctx, img: CanvasImageSource, x: number, y: number, w: number, h: number, fx = 0.5, fy = 0.5) {
  const s = img as { width: number; height: number; videoWidth?: number; videoHeight?: number; naturalWidth?: number; naturalHeight?: number };
  const iw = s.naturalWidth || s.videoWidth || s.width, ih = s.naturalHeight || s.videoHeight || s.height;
  const k = Math.max(w / iw, h / ih), sw = w / k, sh = h / k;
  g.drawImage(img, (iw - sw) * fx, (ih - sh) * fy, sw, sh, x, y, w, h);
}

/** Title lettering: deep extrusion, dark key line, light rim. Wraps to two lines when that is larger. */
function title(g: Ctx, text: string, font: string, cx: number, cy: number, w: number, h: number, fill: [string, string], edge: string, rim: string) {
  const words = text.toUpperCase().split(' ');
  let lines = [words.join(' ')];
  const fit = (ls: string[]) => {
    g.font = `100px ${font}`;
    const m = Math.max(...ls.map((l) => g.measureText(l).width));
    return Math.min((w / m) * 100, h / (ls.length * 0.98));
  };
  let size = fit(lines);
  for (let i = 1; i < words.length; i++) {
    const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')], s = fit(two);
    if (s > size) { size = s; lines = two; }
  }
  g.save();
  g.font = `${size}px ${font}`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  lines.forEach((l, i) => {
    const y = cy + (i - (lines.length - 1) / 2) * size * 0.98;
    g.strokeStyle = edge; g.fillStyle = edge;
    for (let d = Math.round(size * 0.09); d > 0; d--) { g.lineWidth = size * 0.13; g.strokeText(l, cx + d * 0.55, y + d); }
    g.lineWidth = size * 0.15; g.strokeText(l, cx, y);
    g.strokeStyle = rim; g.lineWidth = size * 0.055; g.strokeText(l, cx, y);
    const gr = g.createLinearGradient(0, y - size * 0.45, 0, y + size * 0.42);
    gr.addColorStop(0, fill[0]); gr.addColorStop(0.52, mix(fill[0], fill[1], 0.35)); gr.addColorStop(0.56, fill[1]); gr.addColorStop(1, mix(fill[1], edge, 0.25));
    g.fillStyle = gr; g.fillText(l, cx, y);
  });
  g.restore();
}

export function defaultBackglass(g: Ctx, w: number, h: number, name: string, font: string, c: ArtColors) {
  const r = rng(name.length * 977 + name.charCodeAt(0));
  const night = mix(c.base, '#000000', 0.35), cream = '#fff3d6';
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, night); sky.addColorStop(0.5, mix(c.base, c.primary, 0.55)); sky.addColorStop(0.78, mix(c.primary, c.accent, 0.6)); sky.addColorStop(1, c.accent);
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  const cx = w * 0.5, cy = h * 0.70;
  g.save(); g.translate(cx, cy);
  for (let i = 0; i < 36; i++) { // sunburst
    const a = (i / 36) * Math.PI * 2;
    g.fillStyle = i % 2 ? mix(c.primary, c.accent, 0.35) : night; g.globalAlpha = i % 2 ? 0.5 : 0.34;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * w, Math.sin(a) * w); g.lineTo(Math.cos(a + 0.0873) * w, Math.sin(a + 0.0873) * w); g.fill();
  }
  g.restore(); g.globalAlpha = 1;
  const R = h * 0.31;
  for (const [k, col] of [[1.42, mix(c.primary, night, 0.45)], [1.22, c.primary], [1.06, cream], [1, c.accent]] as [number, string][]) { g.fillStyle = col; g.beginPath(); g.arc(cx, cy, R * k, 0, 7); g.fill(); }
  const sun = g.createRadialGradient(cx - R * 0.3, cy - R * 0.4, R * 0.1, cx, cy, R);
  sun.addColorStop(0, cream); sun.addColorStop(0.5, c.accent); sun.addColorStop(1, mix(c.accent, c.secondary, 0.75));
  g.fillStyle = sun; g.beginPath(); g.arc(cx, cy, R * 0.97, 0, 7); g.fill();
  g.save(); g.beginPath(); g.arc(cx, cy, R * 0.97, 0, 7); g.clip(); // print screen on the disc
  g.fillStyle = mix(c.secondary, night, 0.25);
  for (let y = 0; y < 46; y++) for (let x = 0; x < 46; x++) {
    const px = cx - R + x * R / 22, py = cy - R + (y + (x % 2) * 0.5) * R / 22, s = Math.max(0, (py - cy) / R * 0.55 + 0.35 - x * 0.004) * R * 0.026;
    if (s > 0.4) { g.beginPath(); g.arc(px, py, s, 0, 7); g.fill(); }
  }
  g.restore();
  // layered skyline of simple hills and a checkered lane running into the sun
  [0.74, 0.82, 0.9].forEach((y0, k) => {
    g.fillStyle = mix(mix(c.secondary, night, 0.25 + k * 0.26), '#000000', k * 0.14);
    g.beginPath(); g.moveTo(0, h);
    for (let i = 0; i <= 14; i++) g.lineTo((i / 14) * w, h * (y0 + (r() - 0.35) * 0.09 - 0.07 * Math.abs(i / 14 - 0.5)));
    g.lineTo(w, h); g.fill();
    g.strokeStyle = mix(c.primary, cream, 0.3); g.globalAlpha = 0.55; g.lineWidth = 3; g.stroke(); g.globalAlpha = 1;
  });
  for (let j = 0; j < 9; j++) for (let i = -4; i < 4; i++) {
    const y0 = h * (0.86 + 0.14 * (j / 9) ** 1.6), y1 = h * (0.86 + 0.14 * ((j + 1) / 9) ** 1.6);
    const s0 = w * (0.02 + 0.10 * (y0 / h - 0.86) / 0.14), s1 = w * (0.02 + 0.10 * (y1 / h - 0.86) / 0.14);
    g.fillStyle = (i + j) % 2 ? cream : '#0b0a0c';
    g.beginPath(); g.moveTo(cx + i * s0, y0); g.lineTo(cx + (i + 1) * s0, y0); g.lineTo(cx + (i + 1) * s1, y1); g.lineTo(cx + i * s1, y1); g.fill();
  }
  for (let i = 0; i < 90; i++) { const s = r() ** 3 * 4 + 1; g.fillStyle = cream; g.globalAlpha = 0.35 + r() * 0.6; g.beginPath(); g.arc(r() * w, r() * h * 0.4, s, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  title(g, name, font, w / 2, h * 0.225, w * 0.86, h * 0.34, [cream, c.accent], '#08070a', mix(c.primary, cream, 0.55));
}

/** Uneven backlight: lamps sit behind the print, edges fall off. */
export function backlight(g: Ctx, w: number, h: number) {
  g.save();
  g.globalCompositeOperation = 'multiply';
  const v = g.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, w * 0.66);
  v.addColorStop(0, '#ffffff'); v.addColorStop(1, '#8c847c');
  g.fillStyle = v; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'soft-light';
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
    const x = w * (0.14 + i * 0.24), y = h * (0.2 + j * 0.3);
    const s = g.createRadialGradient(x, y, 0, x, y, w * 0.16);
    s.addColorStop(0, 'rgba(255,244,224,0.5)'); s.addColorStop(1, 'rgba(255,244,224,0)');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
  }
  g.restore();
}

export function defaultSide(g: Ctx, w: number, h: number, name: string, font: string, c: ArtColors) {
  g.fillStyle = c.cabinet; g.fillRect(0, 0, w, h);
  const bands = [c.primary, c.secondary, c.accent, mix(c.primary, '#fff6e0', 0.75)];
  // supergraphic: a stack of stripes that runs along the cabinet and turns around a disc
  const t = h * 0.075, cy = h * 0.52, cx = w * 0.80;
  g.lineCap = 'butt';
  bands.forEach((b, i) => {
    g.strokeStyle = b; g.lineWidth = t * 0.86;
    const r = h * 0.16 + i * t;
    g.beginPath(); g.moveTo(-10, cy + r + h * 0.02); g.lineTo(cx, cy + r + h * 0.02); g.arc(cx, cy + h * 0.02, r, Math.PI / 2, -Math.PI / 2, true); g.lineTo(w * 0.655 - i * t * 1.1, cy - r + h * 0.02); g.stroke();
  });
  g.fillStyle = c.accent; g.beginPath(); g.arc(cx, cy + h * 0.02, h * 0.115, 0, 7); g.fill();
  g.fillStyle = mix(c.cabinet, '#000000', 0.4); g.globalAlpha = 0.55; g.fillRect(0, h * 0.94, w, h * 0.06); g.globalAlpha = 1;
  title(g, name, font, w * 0.32, h * 0.355, w * 0.54, h * 0.44, ['#fff3d6', c.accent], '#0a090b', mix(c.primary, '#ffffff', 0.35));
}

export interface AtlasRect { x: number; y: number; w: number; h: number }
export const ATLAS = {
  w: 2048, h: 1504,
  side: { x: 0, y: 0, w: 2048, h: 662 } as AtlasRect,
  front: { x: 0, y: 676, w: 1100, h: 740 } as AtlasRect,
  wing: { x: 1120, y: 676, w: 230, h: 816 } as AtlasRect,
};
export const atlasUV = (r: AtlasRect) => (u: number, v: number): [number, number] => [(r.x + 1 + u * (r.w - 2)) / ATLAS.w, 1 - (r.y + 1 + (1 - v) * (r.h - 2)) / ATLAS.h];

/** Side, front and backbox-side prints in one texture. */
export function drawDecals(g: Ctx, side: CanvasImageSource | null, name: string, font: string, c: ArtColors) {
  const { side: s, front: f, wing: b } = ATLAS;
  g.fillStyle = c.cabinet; g.fillRect(0, 0, ATLAS.w, ATLAS.h);
  if (side) g.drawImage(side, s.x, s.y, s.w, s.h);
  else { g.save(); g.translate(s.x, s.y); g.beginPath(); g.rect(0, 0, s.w, s.h); g.clip(); defaultSide(g, s.w, s.h, name, font, c); g.restore(); }
  // front: the cabinet colour with stripes that continue from the sides
  g.save(); g.translate(f.x, f.y); g.beginPath(); g.rect(0, 0, f.w, f.h); g.clip();
  g.fillStyle = c.cabinet; g.fillRect(0, 0, f.w, f.h);
  if (side) {
    g.globalAlpha = 0.9; cover(g, side, 0, 0, f.w, f.h, 0.08); g.globalAlpha = 1;
    const d = g.createRadialGradient(f.w / 2, f.h * 0.55, f.h * 0.3, f.w / 2, f.h * 0.5, f.w * 0.6);
    d.addColorStop(0, 'rgba(0,0,0,0.55)'); d.addColorStop(1, 'rgba(0,0,0,0.05)'); g.fillStyle = d; g.fillRect(0, 0, f.w, f.h);
  } else {
    const bands = [c.primary, c.secondary, c.accent, mix(c.primary, '#fff6e0', 0.75)], t = f.h * 0.068;
    bands.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, f.h * 0.60 + i * t, f.w, t * 0.86); });
  }
  g.restore();
  // backbox sides: cabinet colour, vertical stripes, fading darker toward the back
  g.save(); g.translate(b.x, b.y); g.beginPath(); g.rect(0, 0, b.w, b.h); g.clip();
  if (side) { g.save(); g.translate(b.w, 0); g.rotate(Math.PI / 2); cover(g, side, 0, 0, b.h, b.w, 0.9); g.restore(); } else {
    [c.primary, c.secondary, c.accent].forEach((col, i) => { g.fillStyle = col; g.fillRect(b.w * (0.22 + i * 0.16), 0, b.w * 0.135, b.h); });
  }
  g.restore();
}

/** Four lit plastics: coin reject, start button, accent glow, plain lamp. */
export function litAtlas(c: ArtColors): HTMLCanvasElement {
  const [cv, g] = canvas(256, 256);
  const font = '"Barlow Condensed", "Arial Narrow", sans-serif';
  const cell = (x: number, y: number, a: string, b: string) => {
    const r = g.createRadialGradient(x + 64, y + 60, 6, x + 64, y + 64, 84); r.addColorStop(0, a); r.addColorStop(1, b); g.fillStyle = r; g.fillRect(x, y, 128, 128);
  };
  g.textAlign = 'center'; g.textBaseline = 'middle';
  cell(0, 0, '#ffb347', '#c73a06'); g.fillStyle = '#240600'; g.font = `700 64px ${font}`; g.fillText('25¢', 64, 68);
  cell(128, 0, '#fff0cf', '#d88a2c'); g.fillStyle = '#2a1402'; g.font = `700 40px ${font}`; g.fillText('START', 192, 66);
  cell(0, 128, mix(c.primary, '#ffffff', 0.08), c.primary);
  cell(128, 128, '#fff2d8', '#ffce8a');
  return cv;
}
/** Maps the unit square onto a cell of the lit atlas. */
export const litUV = (cx: number, cy: number) => (u: number, v: number): [number, number] => [(cx + 0.03 + u * 0.94) / 2, 1 - (cy + 0.03 + (1 - v) * 0.94) / 2];

/** Light that spills up the inner cabinet walls from the lamps along the playfield edge. */
export function spillTexture(): HTMLCanvasElement {
  const [c, g] = canvas(512, 64);
  g.fillStyle = '#000'; g.fillRect(0, 0, 512, 64);
  g.globalCompositeOperation = 'lighter';
  const r = rng(3);
  for (let i = 0; i < 9; i++) {
    const x = 30 + i * 56 + (r() - 0.5) * 22, k = 0.35 + r() * 0.4;
    const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(255,255,255,${k})`); q.addColorStop(0.4, `rgba(255,255,255,${k * 0.32})`); q.addColorStop(1, 'rgba(255,255,255,0)');
    g.save(); g.translate(x, 58); g.scale(62, 46); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore();
  }
  return c;
}
