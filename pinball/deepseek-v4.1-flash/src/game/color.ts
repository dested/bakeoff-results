export interface RGB {
  r: number;
  g: number;
  b: number;
}

export function parseColor(input: string): RGB {
  const s = (input || '').trim();
  if (s.startsWith('#')) {
    let h = s.slice(1);
    if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
    if (h.length >= 6) {
      const r = parseInt(h.slice(0, 2), 16);
      const g = parseInt(h.slice(2, 4), 16);
      const b = parseInt(h.slice(4, 6), 16);
      if ([r, g, b].every((n) => Number.isFinite(n))) return { r, g, b };
    }
  }
  const m = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (m) return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]) };
  return { r: 255, g: 255, b: 255 };
}

export function rgba(input: string, alpha: number): string {
  const { r, g, b } = parseColor(input);
  return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${Math.max(0, Math.min(1, alpha))})`;
}

export function mix(a: string, b: string, t: number): string {
  const x = parseColor(a);
  const y = parseColor(b);
  const k = Math.max(0, Math.min(1, t));
  const c = (p: number, q: number) => Math.round(p + (q - p) * k);
  return `rgb(${c(x.r, y.r)},${c(x.g, y.g)},${c(x.b, y.b)})`;
}

export function lighten(a: string, k: number): string {
  return mix(a, '#ffffff', k);
}

export function darken(a: string, k: number): string {
  return mix(a, '#000000', k);
}
