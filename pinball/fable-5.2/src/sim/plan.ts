// Top-down blueprint of a layout, as SVG. Used by the CLI and the in-game workshop.
import { dropPositions, heading, rampHalfWidth, rampZ, pathAt, tessellate, type Layout } from './layout';
import type { Vec2 } from './spec';

export function planSvg(L: Layout, art: string | null = null): string {
  const o: string[] = [], { W, H } = L;
  const pts = (p: Vec2[]) => p.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' ');
  o.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-10 -10 ${W + 20} ${H + 20}" width="${W + 20}" height="${H + 20}" font-family="DejaVu Sans, sans-serif">`);
  o.push(`<rect x="-10" y="-10" width="${W + 20}" height="${H + 20}" fill="#0b1a2b"/>`);
  if (art) o.push(art.replace(/<svg[^>]*>/, (m) => m.replace(/\s(width|height)="[^"]*"/g, '').replace('<svg', `<svg x="0" y="0" width="${W}" height="${H}" opacity=".55"`)));
  for (let x = 0; x <= W; x += 50) o.push(`<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#fff" stroke-opacity="${x % 100 ? 0.05 : 0.14}"/>${x % 100 ? '' : `<text x="${x + 1}" y="7" font-size="7" fill="#7fa8c9">${x}</text>`}`);
  for (let y = 0; y <= H; y += 50) o.push(`<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#fff" stroke-opacity="${y % 100 ? 0.05 : 0.14}"/>${y % 100 ? '' : `<text x="1" y="${y - 1}" font-size="7" fill="#7fa8c9">${y}</text>`}`);
  const label = (x: number, y: number, s: string, c = '#fff') => o.push(`<text x="${x}" y="${y}" font-size="7.5" fill="${c}" text-anchor="middle" stroke="#0b1a2b" stroke-width="2" paint-order="stroke">${s}</text>`);
  L.els.forEach((e, i) => {
    const id = e.id && !e.id.startsWith('_') ? e.id : '';
    switch (e.type) {
      case 'wall': { const p = tessellate(L.paths[i]!); o.push(`<polyline points="${pts(p)}" fill="${e.closed && e.id !== '_outer' ? '#4a6b8a88' : 'none'}" stroke="${{ rubber: '#ff7a7a', metal: '#cfe3f5', wood: '#d8a05a', plastic: '#8fe0d0' }[e.material ?? (e.closed ? 'wood' : 'metal')]}" stroke-width="${e.closed ? 2 : e.thickness ?? 3}" stroke-linecap="round" stroke-linejoin="round"/>`); if (id) label(p[0][0], p[0][1] - 3, id, '#9fc'); break; }
      case 'post': o.push(`<circle cx="${e.at[0]}" cy="${e.at[1]}" r="${e.r ?? 8}" fill="#ff7a7a"/>`); break;
      case 'bumper': o.push(`<circle cx="${e.at[0]}" cy="${e.at[1]}" r="${e.r ?? 27}" fill="#e24a6a"/>`); label(e.at[0], e.at[1] + 3, id); break;
      case 'sling': o.push(`<polygon points="${pts([e.a, e.b, e.back])}" fill="#e2a04a88" stroke="#ff7a7a" stroke-width="10" stroke-linejoin="round"/>`); break;
      case 'flipper': { const f = L.flippers.find((q) => q.el === i)!; for (const [a, op] of [[f.rest, 1], [f.up, 0.35]]) o.push(`<line x1="${f.x}" y1="${f.y}" x2="${f.x + f.L * Math.cos(a)}" y2="${f.y + f.L * Math.sin(a)}" stroke="#ffd84a" stroke-opacity="${op}" stroke-width="16" stroke-linecap="round"/>`); break; }
      case 'target': { const [fx, fy] = heading(e.facing), w = (e.width ?? 30) / 2; o.push(`<line x1="${e.at[0] - fy * w}" y1="${e.at[1] + fx * w}" x2="${e.at[0] + fy * w}" y2="${e.at[1] - fx * w}" stroke="#4ae27a" stroke-width="8"/><line x1="${e.at[0]}" y1="${e.at[1]}" x2="${e.at[0] + fx * 12}" y2="${e.at[1] + fy * 12}" stroke="#4ae27a" stroke-width="1"/>`); label(e.at[0] + fx * 16, e.at[1] + fy * 16 + 3, id, '#4ae27a'); break; }
      case 'drops': { const [fx, fy] = heading(e.facing), w = (e.width ?? 25) / 2; dropPositions(e).forEach((p, k) => { o.push(`<line x1="${p.x - fy * w}" y1="${p.y + fx * w}" x2="${p.x + fy * w}" y2="${p.y - fx * w}" stroke="#e2e24a" stroke-width="6"/>`); label(p.x + fx * 10, p.y + fy * 10 + 3, String(k + 1), '#e2e24a'); }); label(e.at[0] + fx * 22, e.at[1] + fy * 22, id, '#e2e24a'); break; }
      case 'rollover': o.push(`<circle cx="${e.at[0]}" cy="${e.at[1]}" r="${e.r ?? 14}" fill="none" stroke="#4ad0e2" stroke-dasharray="2 2"/>`); label(e.at[0], e.at[1] + 3, id, '#4ad0e2'); break;
      case 'spinner': { const [hx, hy] = heading(e.heading), w = (e.width ?? 44) / 2; o.push(`<line x1="${e.at[0] - hy * w}" y1="${e.at[1] + hx * w}" x2="${e.at[0] + hy * w}" y2="${e.at[1] - hx * w}" stroke="#e24ad8" stroke-width="5"/>`); label(e.at[0], e.at[1] - 6, id, '#e24ad8'); break; }
      case 'gate': { const [hx, hy] = heading(e.heading), mx = (e.a[0] + e.b[0]) / 2, my = (e.a[1] + e.b[1]) / 2; o.push(`<line x1="${e.a[0]}" y1="${e.a[1]}" x2="${e.b[0]}" y2="${e.b[1]}" stroke="#aaa" stroke-width="2" stroke-dasharray="4 2"/><line x1="${mx}" y1="${my}" x2="${mx + hx * 16}" y2="${my + hy * 16}" stroke="#aaa"/>`); break; }
      case 'kicker': { const [hx, hy] = heading(e.eject.heading); o.push(`<circle cx="${e.at[0]}" cy="${e.at[1]}" r="${e.r ?? 16}" fill="#000" stroke="#ff9a3a" stroke-width="2"/><line x1="${e.at[0]}" y1="${e.at[1]}" x2="${e.at[0] + hx * 40}" y2="${e.at[1] + hy * 40}" stroke="#ff9a3a"/>`); label(e.at[0], e.at[1] + 3, id, '#ff9a3a'); break; }
      case 'ramp': {
        const g = L.ramps[i]!; const l: Vec2[] = [], r: Vec2[] = [];
        for (let s = 0; s <= g.len + 0.1; s += Math.max(2, g.len / 80)) { const p = pathAt(g.segs, Math.min(s, g.len)), h = rampHalfWidth(g, s); l.push([p.x - p.ty * h, p.y + p.tx * h]); r.unshift([p.x + p.ty * h, p.y - p.tx * h]); }
        o.push(`<polygon points="${pts([...l, ...r])}" fill="${g.style === 'wire' ? '#c9c9ff22' : '#5ad0ff33'}" stroke="#5ad0ff" stroke-width="1.5"/>`);
        const p = pathAt(g.segs, 14), q = pathAt(g.segs, g.sMade), z = pathAt(g.segs, g.len);
        label(p.x, p.y, id, '#5ad0ff'); label(q.x, q.y, 'z' + rampZ(g, g.sMade).toFixed(0), '#5ad0ff'); label(z.x, z.y, 'end z' + rampZ(g, g.len).toFixed(0), '#5ad0ff'); break;
      }
      case 'magnet': o.push(`<circle cx="${e.at[0]}" cy="${e.at[1]}" r="${e.r ?? 60}" fill="none" stroke="#b46aff" stroke-dasharray="6 4"/>`); label(e.at[0], e.at[1], id, '#b46aff'); break;
      case 'light': o.push(`<circle cx="${e.at[0]}" cy="${e.at[1]}" r="${(e.size ?? 11) * 0.8}" fill="${e.color ?? '#fff'}" fill-opacity=".55"/>`); break;
      case 'flasher': o.push(`<circle cx="${e.at[0]}" cy="${e.at[1]}" r="${e.size ?? 14}" fill="${e.color ?? '#fff'}" fill-opacity=".8" stroke="#fff"/>`); break;
      case 'prop': o.push(`<rect x="${e.at[0] - 8}" y="${e.at[1] - 8}" width="16" height="16" fill="none" stroke="#f0f"/>`); label(e.at[0], e.at[1] + 3, id || 'prop', '#f8f'); break;
    }
  });
  o.push('</svg>');
  return o.join('\n');
}
