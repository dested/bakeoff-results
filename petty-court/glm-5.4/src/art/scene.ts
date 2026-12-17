import type { Stroke } from '../sim/types';
import { fonts } from '../theme';

export type FontKey = keyof typeof fonts;

export type Op =
  | { k: 'rect'; x: number; y: number; w: number; h: number; r?: number; fill?: string; stroke?: string; sw?: number; dash?: number }
  | { k: 'ellipse'; cx: number; cy: number; rx: number; ry: number; fill?: string; stroke?: string; sw?: number }
  | { k: 'circle'; cx: number; cy: number; r: number; fill?: string; stroke?: string; sw?: number }
  | { k: 'path'; d: string; fill?: string; stroke?: string; sw?: number; cap?: 'round' | 'butt'; join?: 'round' | 'miter'; dash?: number; opacity?: number }
  | {
      k: 'text';
      x: number;
      y: number;
      size: number;
      text: string;
      font: FontKey;
      color: string;
      align?: 'left' | 'center' | 'right';
      ls?: number;
      /** rotation in degrees around x,y */
      rot?: number;
      opacity?: number;
      italic?: boolean;
    }
  | { k: 'image'; x: number; y: number; w: number; h: number; src: string; r?: number }
  | { k: 'draw'; x: number; y: number; w: number; h: number; strokes: Stroke[]; bg?: string; r?: number };

export interface Scene {
  w: number;
  h: number;
  bg?: string;
  ops: Op[];
}

export const rect = (x: number, y: number, w: number, h: number, fill: string, extra: Partial<Extract<Op, { k: 'rect' }>> = {}): Op => ({
  k: 'rect',
  x,
  y,
  w,
  h,
  fill,
  ...extra,
});
export const circle = (cx: number, cy: number, r: number, fill: string, extra: Partial<Extract<Op, { k: 'circle' }>> = {}): Op => ({ k: 'circle', cx, cy, r, fill, ...extra });
export const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string, extra: Partial<Extract<Op, { k: 'ellipse' }>> = {}): Op => ({ k: 'ellipse', cx, cy, rx, ry, fill, ...extra });
export const path = (d: string, fill?: string, extra: Partial<Extract<Op, { k: 'path' }>> = {}): Op => ({ k: 'path', d, fill, ...extra });
export const text = (
  x: number,
  y: number,
  size: number,
  str: string,
  font: FontKey,
  color: string,
  extra: Partial<Extract<Op, { k: 'text' }>> = {},
): Op => ({ k: 'text', x, y, size, text: str, font, color, ...extra });

/** Rough per-character width factors for wrapping without measuring. */
const CHAR_W: Record<FontKey, number> = {
  display: 0.46,
  mono: 0.6,
  monoBold: 0.6,
  sans: 0.54,
  sansMedium: 0.55,
  sansBold: 0.56,
};

export function wrapText(str: string, size: number, maxW: number, font: FontKey, maxLines = 99): string[] {
  const words = str.split(/\s+/);
  const cw = size * CHAR_W[font];
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (next.length * cw > maxW && line) {
      lines.push(line);
      line = w;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const cut = lines.slice(0, maxLines);
    cut[maxLines - 1] = cut[maxLines - 1].replace(/[.,;:!?]?$/, '') + '…';
    return cut;
  }
  return lines;
}

/** Estimate rendered width in scene units */
export function textWidth(str: string, size: number, font: FontKey, ls = 0) {
  return str.length * size * CHAR_W[font] + Math.max(0, str.length - 1) * ls;
}

export function translateOps(ops: Op[], dx: number, dy: number): Op[] {
  const m = (o: Op): Op => {
    switch (o.k) {
      case 'rect':
        return { ...o, x: o.x + dx, y: o.y + dy };
      case 'ellipse':
        return { ...o, cx: o.cx + dx, cy: o.cy + dy };
      case 'circle':
        return { ...o, cx: o.cx + dx, cy: o.cy + dy };
      case 'text':
        return { ...o, x: o.x + dx, y: o.y + dy };
      case 'image':
      case 'draw':
        return { ...o, x: o.x + dx, y: o.y + dy };
      default:
        return o;
    }
  };
  return ops.map(m);
}

/** turns strokes (normalized 0..1 points) into drawable path strings in a box */
export function strokesToPaths(strokes: Stroke[], x: number, y: number, w: number, h: number): Array<{ d: string; stroke: string; sw: number }> {
  const out: Array<{ d: string; stroke: string; sw: number }> = [];
  for (const s of strokes) {
    if (!s.points || s.points.length === 0) continue;
    const pts = s.points.map(([px, py]) => [x + px * w, y + py * h] as [number, number]);
    let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1];
      const [bx, by] = pts[i];
      d += ` Q${ax.toFixed(1)} ${ay.toFixed(1)} ${((ax + bx) / 2).toFixed(1)} ${((ay + by) / 2).toFixed(1)}`;
    }
    const last = pts[pts.length - 1];
    d += ` L${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
    out.push({ d, stroke: s.color, sw: s.width });
  }
  return out;
}
