// Canvas work: the printed playfield, baked bulb light and contact shadows, plastics, labels.
import { BALL_R, dropPositions, heading, pathAt, tessellate, type Layout } from '../sim/layout';
import type { ArtText, LightSpec, TableSpec, Vec2 } from '../sim/spec';

export type Ctx = CanvasRenderingContext2D;
/** Software canvas: these are painted once and uploaded. Keeps dozens of blurs and clips out of the GPU queue at start-up. */
export function canvas(w: number, h: number): [HTMLCanvasElement, Ctx] { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })!]; }

const FONT_CSS: Record<string, () => Promise<unknown>> = {
  'Bungee': () => import('@fontsource/bungee'), 'Bungee Shade': () => import('@fontsource/bungee-shade'), 'Black Ops One': () => import('@fontsource/black-ops-one'),
  'Rye': () => import('@fontsource/rye'), 'Monoton': () => import('@fontsource/monoton'), 'Bangers': () => import('@fontsource/bangers'), 'Orbitron': () => import('@fontsource/orbitron/900.css'),
  'Righteous': () => import('@fontsource/righteous'), 'Pirata One': () => import('@fontsource/pirata-one'), 'Limelight': () => import('@fontsource/limelight'),
  'Press Start 2P': () => import('@fontsource/press-start-2p'), 'Pixelify Sans': () => import('@fontsource/pixelify-sans/700.css'), 'Jersey 10': () => import('@fontsource/jersey-10'),
  'Silkscreen': () => import('@fontsource/silkscreen/700.css'), 'Barlow Condensed': () => import('@fontsource/barlow-condensed/700.css'), 'Bowlby One SC': () => import('@fontsource/bowlby-one-sc'),
  'Lobster': () => import('@fontsource/lobster'), 'Rubik Mono One': () => import('@fontsource/rubik-mono-one'), 'Audiowide': () => import('@fontsource/audiowide'),
  'Metal Mania': () => import('@fontsource/metal-mania'), 'Cinzel Decorative': () => import('@fontsource/cinzel-decorative/900.css'), 'Faster One': () => import('@fontsource/faster-one'),
  'Big Shoulders Display': () => import('@fontsource/big-shoulders-display/900'), 'IBM Plex Mono': () => import('@fontsource/ibm-plex-mono/500.css'),
};
export const FONTS = Object.keys(FONT_CSS);
const WEIGHT: Record<string, number> = { 'Orbitron': 900, 'Pixelify Sans': 700, 'Silkscreen': 700, 'Barlow Condensed': 700, 'Cinzel Decorative': 900, 'Big Shoulders Display': 900, 'IBM Plex Mono': 500 };
export const fontCss = (name: string | undefined, px: number) => { const n = name && FONT_CSS[name] ? name : 'Barlow Condensed'; return `${WEIGHT[n] ?? 400} ${px}px "${n}", "Barlow Condensed", sans-serif`; };
const loaded = new Map<string, Promise<unknown>>();
export function loadFont(name: string | undefined) {
  const n = name && FONT_CSS[name] ? name : 'Barlow Condensed';
  if (!loaded.has(n)) loaded.set(n, FONT_CSS[n]().then(() => document.fonts.load(fontCss(n, 40))).catch(() => {}));
  return loaded.get(n)!;
}

/** Rasterise SVG markup (or fetch /tables/<file>.svg) at the size we need. */
export async function loadSvg(src: string | undefined, w: number, h: number): Promise<HTMLImageElement | null> {
  if (!src) return null;
  let text = src.trim();
  if (!text.startsWith('<')) { const r = await fetch('/tables/' + text + '?t=' + Date.now()); if (!r.ok) return null; text = (await r.text()).trim(); }
  text = text.replace(/<svg([^>]*)>/, (_, a: string) => {
    let t = a.replace(/\s(width|height)="[^"]*"/g, ''); if (!/viewBox/.test(t)) t += ` viewBox="0 0 ${w} ${h}"`; if (!/xmlns=/.test(t)) t += ' xmlns="http://www.w3.org/2000/svg"';
    if (!/preserveAspectRatio/.test(t)) t += ' preserveAspectRatio="none"';
    return `<svg${t} width="${w}" height="${h}">`;
  });
  const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
  try { const im = new Image(); im.src = url; await im.decode(); return im; } catch { console.warn('table art: the SVG could not be read'); return null; }
  finally { setTimeout(() => URL.revokeObjectURL(url), 5000); }
}

const rgba = (c: string, a: number) => { const x = canvas1(); x.fillStyle = '#000'; x.fillStyle = c; const s = x.fillStyle as string; if (s.startsWith('#')) { const n = parseInt(s.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; } return s.replace(/rgba?\(([^)]+)\)/, (_, q: string) => `rgba(${q.split(',').slice(0, 3).join(',')},${a})`); };
let c1: Ctx | null = null; const canvas1 = () => (c1 ??= canvas(1, 1)[1]);
export { rgba };

export function drawText(g: Ctx, t: ArtText, font: string | undefined) {
  g.save(); g.translate(t.at[0], t.at[1]); g.rotate(((t.rotate ?? 0) * Math.PI) / 180); g.globalAlpha = t.alpha ?? 1;
  g.font = fontCss(t.font ?? font, t.size); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const put = (s: string) => { if (t.outline) { g.strokeStyle = t.outline; g.lineWidth = t.size * 0.22; g.strokeText(s, 0, 0); } g.fillStyle = t.color ?? '#fff'; g.fillText(s, 0, 0); };
  const sp = t.spacing ?? 0;
  if (!t.arc && !sp) put(t.text);
  else {
    const ws = [...t.text].map((c) => g.measureText(c).width + sp), total = ws.reduce((a, b) => a + b, 0); let x = -total / 2;
    [...t.text].forEach((c, i) => {
      const m = x + ws[i] / 2; x += ws[i]; g.save();
      if (t.arc) { const a = m / t.arc; g.translate(Math.sin(a) * t.arc, t.arc - Math.cos(a) * t.arc); g.rotate(a); } else g.translate(m, 0);
      put(c); g.restore();
    });
  }
  g.restore();
}

/** SDF-free outline of an insert, for the printed ring around it. */
export function insertPath(g: Ctx, l: LightSpec, grow = 0) {
  const r = (l.size ?? 11) + grow; g.save(); g.translate(l.at[0], l.at[1]); g.rotate(((l.heading ?? 0) * Math.PI) / 180); g.beginPath();
  switch (l.shape ?? 'circle') {
    case 'circle': g.arc(0, 0, r, 0, 7); break;
    case 'arrow': g.moveTo(0, -r * 1.25); g.lineTo(r * 0.85, r * 0.1); g.lineTo(r * 0.42, r * 0.1); g.lineTo(r * 0.42, r * 1.1); g.lineTo(-r * 0.42, r * 1.1); g.lineTo(-r * 0.42, r * 0.1); g.lineTo(-r * 0.85, r * 0.1); g.closePath(); break;
    case 'triangle': g.moveTo(0, -r * 1.1); g.lineTo(r * 0.95, r * 0.8); g.lineTo(-r * 0.95, r * 0.8); g.closePath(); break;
    case 'rect': g.roundRect(-r * 1.3, -r * 0.7, r * 2.6, r * 1.4, r * 0.2); break;
    case 'bar': g.roundRect(-r * 1.6, -r * 0.4, r * 3.2, r * 0.8, r * 0.3); break;
    case 'star': for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, q = i % 2 ? r * 0.5 : r * 1.15; g.lineTo(Math.sin(a) * q, -Math.cos(a) * q); } g.closePath(); break;
    case 'diamond': g.moveTo(0, -r * 1.2); g.lineTo(r * 0.8, 0); g.lineTo(0, r * 1.2); g.lineTo(-r * 0.8, 0); g.closePath(); break;
    case 'hex': for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; g.lineTo(Math.sin(a) * r * 1.08, -Math.cos(a) * r * 1.08); } g.closePath(); break;
  }
  g.restore();
}

function wood(g: Ctx, W: number, H: number) {
  g.fillStyle = '#d9ab6f'; g.fillRect(0, 0, W, H);
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 1400; i++) {
    const x = rnd() * W, y = rnd() * H, l = 60 + rnd() * 320; g.strokeStyle = rnd() > 0.5 ? `rgba(120,70,25,${0.03 + rnd() * 0.08})` : `rgba(255,225,170,${0.03 + rnd() * 0.08})`; g.lineWidth = 0.3 + rnd() * 1.3;
    g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + rnd() * 5 - 2.5, y + l * 0.3, x + rnd() * 7 - 3.5, y + l * 0.6, x + rnd() * 5 - 2.5, y + l); g.stroke();
  }
}

function defaultArt(g: Ctx, t: TableSpec, W: number, H: number) {
  const c = t.theme.colors;
  const b = g.createRadialGradient(W * 0.46, H * 0.48, 20, W * 0.46, H * 0.48, H * 0.75); b.addColorStop(0, rgba(c.primary, 0.75)); b.addColorStop(0.5, rgba(c.primary, 0.2)); b.addColorStop(1, rgba(c.base, 0));
  g.fillStyle = b; g.fillRect(0, 0, W, H);
  g.save(); g.translate(W * 0.46, 880);
  for (let i = 0; i < 36; i++) { g.rotate(Math.PI / 18); g.fillStyle = i % 2 ? rgba(c.secondary, 0.16) : rgba(c.accent, 0.07); g.beginPath(); g.moveTo(0, 0); g.lineTo(-90, -1100); g.lineTo(90, -1100); g.fill(); }
  g.restore();
  g.strokeStyle = rgba(c.accent, 0.5); g.lineWidth = 3; for (let r = 60; r < 300; r += 44) { g.beginPath(); g.arc(W * 0.46, 560, r, 0, 7); g.stroke(); }
}

export interface PlayfieldArt { albedo: HTMLCanvasElement; gi: HTMLCanvasElement; ao: HTMLCanvasElement; plastics: HTMLCanvasElement }

export function insidePoly(P: Vec2[], x: number, y: number) { let r = false; for (let a = 0, b = P.length - 1; a < P.length; b = a++) if (P[a][1] > y !== P[b][1] > y && x < ((P[b][0] - P[a][0]) * (y - P[a][1])) / (P[b][1] - P[a][1]) + P[a][0]) r = !r; return r; }

/** Bulbs hide under the plastics: one near each corner of every island and in each sling. */
export function giBulbs(L: Layout): Vec2[] {
  const out: Vec2[] = [];
  const add = (x: number, y: number) => { if (x > 4 && x < L.W - 4 && y > 4 && y < L.H - 60 && !out.some((q) => Math.hypot(q[0] - x, q[1] - y) < 34)) out.push([x, y]); };
  L.els.forEach((e, i) => {
    if (e.type === 'wall' && e.closed && e.id !== '_outer') { const p = tessellate(L.paths[i]!); let cx = 0, cy = 0; for (const q of p) { cx += q[0] / p.length; cy += q[1] / p.length; } 
      // a little way in from each corner, wherever that is still under the plastic with room around it
      for (let k = 0; k < p.length; k++) for (const [ux, uy] of [[cx - p[k][0], cy - p[k][1]], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const l = Math.hypot(ux, uy) || 1, x = p[k][0] + (ux / l) * 13, y = p[k][1] + (uy / l) * 13; if ([[0, 0], [7, 0], [-7, 0], [0, 7], [0, -7]].every(([a, b]) => insidePoly(p, x + a, y + b))) { add(x, y); break; } } }
    if (e.type === 'sling') { add((e.a[0] + e.b[0] + e.back[0]) / 3, (e.a[1] + e.b[1] + e.back[1]) / 3); add(e.a[0], e.a[1] + 14); }
    if (e.type === 'rollover' && e.at[1] < 160) add(e.at[0], e.at[1] - 26);
    if (e.type === 'post' && (e.r ?? 8) > 5) add(e.at[0], e.at[1]);
    if (e.type === 'bumper') add(e.at[0], e.at[1]);
  });
  return out;
}

export function paintPlayfield(L: Layout, art: CanvasImageSource | null, plasticArt: CanvasImageSource | null, px: number): PlayfieldArt {
  const { W, H, spec } = L, c = spec.theme.colors;
  const [albedo, g] = canvas(Math.round(W * px), Math.round(H * px));
  g.scale(px, px);
  if (spec.theme.art?.wood) wood(g, W, H); else { g.fillStyle = c.base; g.fillRect(0, 0, W, H); }
  if (art) g.drawImage(art, 0, 0, W, H); else if (!spec.theme.art?.wood) defaultArt(g, spec, W, H);
  // shooter lane: bare groove
  if (L.lane) { const x = L.lane.left; const s = g.createLinearGradient(x, 0, W, 0); s.addColorStop(0, 'rgba(0,0,0,.55)'); s.addColorStop(0.5, 'rgba(255,255,255,.10)'); s.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = s; g.fillRect(x, 190, W - x, H); }
  for (const t of spec.theme.art?.text ?? []) drawText(g, t, spec.theme.font?.title);
  // printed rings and captions around inserts
  const label = spec.theme.font?.label ?? 'Barlow Condensed';
  for (const e of L.els) {
    if (e.type === 'light') {
      insertPath(g, e, 3.4); g.fillStyle = 'rgba(0,0,0,.75)'; g.fill(); insertPath(g, e, 2.2); g.strokeStyle = rgba(c.accent, 0.95); g.lineWidth = 0.9; g.stroke();
      if (e.caption) { const r = (e.size ?? 11) * ((e.shape ?? 'circle') === 'arrow' ? 1.35 : 1.05); e.caption.split('\n').forEach((s, i) => drawText(g, { text: s, at: [e.at[0], e.at[1] + r + 8 + i * 8], size: 8.5, color: '#fff', outline: 'rgba(0,0,0,.8)', spacing: 0.4 }, label)); }
    }
    if (e.type === 'kicker') { g.beginPath(); g.arc(e.at[0], e.at[1], (e.r ?? 16) + 6, 0, 7); g.fillStyle = 'rgba(0,0,0,.6)'; g.fill(); g.strokeStyle = rgba(e.color ?? c.accent, 1); g.lineWidth = 1.6; g.stroke(); }
    if (e.type === 'rollover' && e.style !== 'star') { const [hx, hy] = heading(e.heading ?? 180); g.save(); g.translate(e.at[0], e.at[1]); g.rotate(Math.atan2(hx, -hy)); g.fillStyle = 'rgba(0,0,0,.85)'; g.beginPath(); g.roundRect(-2.2, -17, 4.4, 34, 2.2); g.fill(); g.restore(); }
    if (e.type === 'bumper') { g.beginPath(); g.arc(e.at[0], e.at[1], (e.r ?? 27) + 9, 0, 7); g.strokeStyle = rgba(e.color ?? c.secondary, 0.9); g.lineWidth = 3; g.stroke(); }
  }
  // drop-target slots
  for (const e of L.els) if (e.type === 'drops') { const [fx, fy] = heading(e.facing), w = (e.width ?? 25) / 2 + 1; g.strokeStyle = 'rgba(0,0,0,.9)'; g.lineWidth = 6; for (const p of dropPositions(e)) { g.beginPath(); g.moveTo(p.x - fy * w, p.y + fx * w); g.lineTo(p.x + fy * w, p.y - fx * w); g.stroke(); } }

  // ---- baked: contact shadow
  const [ao, a] = canvas(W, H); a.fillStyle = '#fff'; a.fillRect(0, 0, W, H);
  const solids = (draw: (g: Ctx) => void) => { const [tmp, g] = canvas(W, H); g.strokeStyle = g.fillStyle = '#000'; draw(g); for (const [blur, al] of [[8, 0.5], [2.5, 0.55]] as const) { a.filter = `blur(${blur}px)`; a.globalAlpha = al; a.drawImage(tmp, 0, 0); } a.filter = 'none'; a.globalAlpha = 1; };
  solids((g) => {
    L.els.forEach((e, i) => {
      const p = L.paths[i];
      if (e.type === 'wall' && e.id !== '_outer' && p) { const pts = tessellate(p); g.beginPath(); pts.forEach((v, k) => (k ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]))); if (e.closed) { g.closePath(); g.globalAlpha = 0.65; g.fill(); g.globalAlpha = 1; } g.lineWidth = e.thickness ?? 3; g.stroke(); }
      if (e.type === 'post' || e.type === 'bumper') { g.beginPath(); g.arc(e.at[0], e.at[1], (e.r ?? (e.type === 'post' ? 8 : 27)) + 2, 0, 7); g.fill(); }
      if (e.type === 'sling') { g.beginPath(); g.moveTo(...e.a); g.lineTo(...e.b); g.lineTo(...e.back); g.closePath(); g.lineWidth = 10; g.globalAlpha = 0.6; g.fill(); g.globalAlpha = 1; g.stroke(); }
      if (e.type === 'target') { const [fx, fy] = heading(e.facing), w = (e.width ?? 30) / 2; g.beginPath(); g.moveTo(e.at[0] - fy * w, e.at[1] + fx * w); g.lineTo(e.at[0] + fy * w, e.at[1] - fx * w); g.lineWidth = 7; g.stroke(); }
      const r = L.ramps[i]; if (r) { g.beginPath(); for (let s = 0; s <= r.len; s += 6) { const v = pathAt(r.segs, s); g.lineTo(v.x, v.y); } g.lineWidth = r.width * 0.7; g.globalAlpha = r.style === 'wire' ? 0.12 : 0.3; g.stroke(); g.globalAlpha = 1; }
    });
    g.lineWidth = 8; g.beginPath(); tessellate(L.paths[0]!).forEach((v, k) => (k ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]))); g.stroke();
  });

  // ---- baked: light from the bulbs, each with the hard shadows its neighbours cast
  const [sharp, h] = canvas(W, H); h.fillStyle = '#000'; h.fillRect(0, 0, W, H); h.globalCompositeOperation = 'lighter';
  const giCol = c.gi ?? '#ffd9a0'; const R = 190;
  for (const b of giBulbs(L)) {
    const poly = visibility(L, b, R);
    h.save(); h.beginPath(); poly.forEach((p, i) => (i ? h.lineTo(p[0], p[1]) : h.moveTo(p[0], p[1]))); h.closePath();
    const s = h.createRadialGradient(b[0], b[1], 2, b[0], b[1], R); s.addColorStop(0, rgba(giCol, 0.95)); s.addColorStop(0.12, rgba(giCol, 0.6)); s.addColorStop(0.35, rgba(giCol, 0.24)); s.addColorStop(0.7, rgba(giCol, 0.06)); s.addColorStop(1, rgba(giCol, 0));
    h.fillStyle = s; h.fill(); h.restore();
  }
  const [gi, hb] = canvas(W, H); hb.filter = 'blur(1.6px)'; hb.drawImage(sharp, 0, 0); hb.filter = 'none';

  // ---- plastics
  const [plastics, p] = canvas(Math.round(W * 2.5), Math.round(H * 2.5)); p.scale(2.5, 2.5);
  if (plasticArt) { p.fillStyle = c.plastic ?? c.primary; p.fillRect(0, 0, W, H); p.drawImage(plasticArt, 0, 0, W, H); }
  else {
    const s = p.createLinearGradient(0, 0, W * 0.4, H); s.addColorStop(0, c.primary); s.addColorStop(0.45, c.plastic ?? c.primary); s.addColorStop(1, c.secondary); p.fillStyle = s; p.fillRect(0, 0, W, H);
    if (art) { p.globalAlpha = 0.35; p.globalCompositeOperation = 'overlay'; p.drawImage(art, 0, 0, W, H); p.globalCompositeOperation = 'source-over'; p.globalAlpha = 1; }
    p.strokeStyle = 'rgba(255,255,255,.13)'; p.lineWidth = 5; for (let i = -H; i < W + H; i += 17) { p.beginPath(); p.moveTo(i, 0); p.lineTo(i - H, H); p.stroke(); }
  }
  // keyline inside every plastic edge
  L.els.forEach((e, i) => {
    const pts: Vec2[] | null = e.type === 'wall' && e.closed && e.id !== '_outer' ? tessellate(L.paths[i]!) : e.type === 'sling' ? [e.a, e.b, e.back] : null; if (!pts) return;
    if (e.type === 'sling' || (e.type === 'wall' && e.color)) { p.save(); p.beginPath(); pts.forEach((v, k) => (k ? p.lineTo(v[0], v[1]) : p.moveTo(v[0], v[1]))); p.closePath(); if (!plasticArt || (e as any).color) { p.fillStyle = (e as any).color ?? c.secondary; p.lineWidth = 12; p.strokeStyle = p.fillStyle; p.lineJoin = 'round'; p.stroke(); p.fill(); } p.restore(); }
    p.beginPath(); pts.forEach((v, k) => (k ? p.lineTo(v[0], v[1]) : p.moveTo(v[0], v[1]))); p.closePath(); p.lineJoin = 'round'; p.strokeStyle = 'rgba(0,0,0,.5)'; p.lineWidth = 7; p.save(); p.clip(); p.stroke(); p.strokeStyle = rgba(c.accent, 0.95); p.lineWidth = 3; p.stroke(); p.restore();
  });
  return { albedo, gi, ao, plastics };
}

/** 2D light visibility: cast rays at every wall end from the bulb. */
function visibility(L: Layout, b: Vec2, R: number): Vec2[] {
  const seg: [number, number, number, number][] = [];
  for (const c of L.colliders) {
    if (c.act === 5 || c.kind > 2 || c.el < 0 || L.ramps[c.el]) continue;
    const e = L.els[c.el]; if (e.type === 'wall' && e.closed) continue; // plastics stand on thin posts: light passes under
    if (e.type === 'drops' || e.type === 'sling') continue;
    if (c.maxX < b[0] - R || c.minX > b[0] + R || c.maxY < b[1] - R || c.minY > b[1] + R) continue;
    if (c.kind === 0) seg.push([c.ax, c.ay, c.bx, c.by]);
    else if (c.kind === 1) { const n = Math.ceil(Math.abs(c.da) / 0.15); for (let i = 0; i < n; i++) { const a = c.a0 + (c.da * i) / n, d = c.a0 + (c.da * (i + 1)) / n; seg.push([c.cx + c.R * Math.cos(a), c.cy + c.R * Math.sin(a), c.cx + c.R * Math.cos(d), c.cy + c.R * Math.sin(d)]); } }
    else { const d = Math.hypot(c.cx - b[0], c.cy - b[1]); if (d < c.R + 2) continue; const nx = -(c.cy - b[1]) / d, ny = (c.cx - b[0]) / d; seg.push([c.cx - nx * c.R * 0.7, c.cy - ny * c.R * 0.7, c.cx + nx * c.R * 0.7, c.cy + ny * c.R * 0.7]); }
  }
  const ang: number[] = []; for (let i = 0; i < 90; i++) ang.push((i / 90) * Math.PI * 2 - Math.PI);
  for (const s of seg) for (const k of [0, 2]) { const a = Math.atan2(s[k + 1] - b[1], s[k] - b[0]); ang.push(a - 1e-3, a, a + 1e-3); }
  ang.sort((x, y) => x - y);
  return ang.map((a) => {
    const dx = Math.cos(a), dy = Math.sin(a); let t = R;
    for (const s of seg) { const ex = s[2] - s[0], ey = s[3] - s[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue; const u = ((s[0] - b[0]) * ey - (s[1] - b[1]) * ex) / den, v = ((s[0] - b[0]) * dy - (s[1] - b[1]) * dx) / den; if (u > 3 && u < t && v >= 0 && v <= 1) t = u; }
    return [b[0] + dx * t, b[1] + dy * t] as Vec2;
  });
}
void BALL_R;
