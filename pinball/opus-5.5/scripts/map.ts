// Draws a table's physics as an SVG, with every shot from a cradle on each flipper.
import { Game, Table } from '../src/engine/game';

type Path = { p: number[][]; c: string };
/** Let the ball roll down each flipper and flip at 60 different moments; follow it until it has hit something worth hitting. */
export function shotMap(T: Table) {
  const paths: Path[] = [], hits = { left: {} as Record<string, number>, right: {} as Record<string, number> }; const good = ['target', 'lane', 'spinner', 'hole', 'ramp', 'bumper', 'zone', 'kickback'];
  for (const side of ['left', 'right'] as const) for (let k = 0; k < 60; k++) {
    const g = new Game(T, 5, { quiet: true, balls: 1 }); g.start(); g.world.balls.length = 0; g.phase = 'live'; g.saveUntil = -1;
    const f = g.world.flippers.find((q) => q.left === (side === 'left')); if (!f) continue; const s = side === 'left' ? 1 : -1; const b = g.world.addBall(f.x + s * 8, f.y - 26); b.launched = true; let first = ''; const hit = g.hit.bind(g); g.hit = (kind, p, q, v) => { const part = T.parts[p]; if (!first && (good.includes(part.type) || kind === 'enter')) { if (kind !== 'enter') first = part.id!; } hit(kind, p, q, v); };
    const p: number[][] = []; let on = -1; for (let i = 0; i < 2600 && b.mode !== 3; i++) { const d = Math.abs(b.x - f.x); if (on < 0 && d > 18 + k) { on = i; first = ''; } if (on >= 0) { g.input[side] = i < on + 180; if (i % 4 === 0) p.push([b.x, b.y]); if (first) break; if (b.mode === 0 && b.vy > 0 && i > on + 500) break; } g.step(); }
    if (first) hits[side][first] = (hits[side][first] ?? 0) + 1; paths.push({ p, c: side === 'left' ? `hsl(${k * 4} 80% 45%)` : `hsl(${180 + k * 3} 80% 45%)` });
  }
  return { paths, hits };
}
export function drawMap(T: Table, paths: Path[]): string {
  const o: string[] = []; const line = (p: number[][], s: string, w = 2, x = '') => o.push(`<polyline points="${p.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ')}" fill="none" stroke="${s}" stroke-width="${w}" ${x}/>`); const circ = (x: number, y: number, r: number, f: string, s = 'none') => o.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${s}"/>`); const txt = (x: number, y: number, t: string) => o.push(`<text x="${x}" y="${y}" font-size="9" fill="#333" font-family="sans-serif">${t}</text>`);
  for (const c of T.cols) { const col = ({ sling: '#ee3333', bumper: '#ee8800', target: '#0088cc', gate: '#00aa00', ramp: '#bb00bb' } as Record<string, string>)[T.parts[c.part].type] ?? '#444444'; if (c.kind === 0) line([[c.ax, c.ay], [c.bx, c.by]], col, Math.max(1, c.h * 2)); else if (c.kind === 2) circ(c.cx, c.cy, c.r + c.h, col + '88'); else { const a = Math.atan2(c.my, c.mx), h = Math.acos(c.cosHalf), p: number[][] = []; for (let i = -16; i <= 16; i++) p.push([c.cx + Math.cos(a + (h * i) / 16) * c.r, c.cy + Math.sin(a + (h * i) / 16) * c.r]); line(p, col, Math.max(1, c.h * 2)); } }
  const q = { x: 0, y: 0, z: 0, tx: 0, ty: 0, k: 0, dz: 0 }; for (const r of T.ramps) { const p: number[][] = []; for (let s = 0; s <= r.path.length; s += 6) { r.path.at(s, q); p.push([q.x, q.y]); } line(p, '#bb00bb33', r.hw * 2); line(p, '#bb00bb', 1, 'stroke-dasharray="4 4"'); }
  for (const s of T.sensors) line([[s.ax, s.ay], [s.bx, s.by]], '#00aa0088', 3); for (const p of T.parts as any[]) { if (['disc', 'magnet', 'hole', 'zone'].includes(p.type)) circ(p.at[0], p.at[1], p.r ?? 19, '#0088ff22', '#0088ff'); if (p.type === 'light') circ(p.at[0], p.at[1], p.r ?? 10, '#ffdd0066', '#aa8800'); if (p.at && p.type !== 'post' && p.type !== 'toy') txt(p.at[0] + 4, p.at[1], p.id); if (p.type === 'ramp') txt(p.path[0][0] - 12, p.path[0][1] + 12, p.id); }
  const g = new Game(T, 1, { quiet: true }); for (const f of g.world.flippers) for (const a of [f.a0, f.a1]) line([[f.x, f.y], [f.x + Math.cos(a) * f.len, f.y + Math.sin(a) * f.len]], a === f.a0 ? '#cc2222' : '#cc222288', 14, 'stroke-linecap="round"'); for (const p of paths) line(p.p, p.c, 0.8);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${T.W} ${T.H}" width="822" height="1707"><rect width="100%" height="100%" fill="#fff"/>${o.join('')}</svg>`;
}
