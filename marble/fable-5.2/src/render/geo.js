import * as THREE from 'three';
import { Rng, lerp, smooth } from '../rng.js';

const ig = (g) => { const o = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); if (g.index) o.setIndex(g.index); return o; };

// A plate that is already broken: about 14 shards that fit together so well that nobody can tell, until they don't.
export function plateGeometry(TH = 60, rings = 1) {
  const rng = new Rng(42), prof = []; // r, y along the top from the middle out, round the lip and back underneath
  const top = (r) => 0.15 * smooth(0.56, 0.99, r) ** 1.15 - 0.012 * (1 - smooth(0.0, 0.5, r)), thick = 0.05;
  const rs = rings ? [0, 0.22, 0.4, 0.54, 0.6, 0.67, 0.75, 0.84, 0.92, 0.975] : [0, 0.3, 0.54, 0.62, 0.74, 0.88, 0.975];
  for (const r of rs) prof.push([r, top(r), r]); const lipY = top(0.99);
  prof.push([0.995, lipY + 0.012, 0.99], [1.0, lipY - 0.015, 0.995], [0.985, lipY - 0.045, 0.99]);
  for (let i = rs.length - 2; i >= 0; i--) { const r = rs[i]; let y = top(r) - thick; if (r >= 0.5 && r <= 0.61) y -= 0.075; prof.push([r, y, r]); }
  const K = prof.length, sites = [], raw = []; for (let i = 0; i < 14; i++) { const ring = i < 1 ? 0.06 : i < 5 ? 0.42 : 0.82, n = i < 5 ? 4 : 9, a = ((i + rng.range(-0.28, 0.28)) / n) * Math.PI * 2; sites.push([Math.cos(a) * ring, Math.sin(a) * ring, rng.next()]); raw.push(new THREE.Vector2(Math.cos(a) * ring, Math.sin(a) * ring)); }
  const ang = (i, r) => (i / TH) * Math.PI * 2 + 0.05 * Math.sin(r * 17 + i * 1.7) * r;
  const shardOf = (i, k) => { const r = (prof[k][2] + prof[k + 1][2]) / 2, a = ang(i + 0.5, r), x = Math.cos(a) * r + 0.05 * Math.sin(a * 9 + r * 11), z = Math.sin(a) * r + 0.05 * Math.cos(a * 7 - r * 13); let b = 0, bd = 9; sites.forEach((s, j) => { const d = (x - s[0]) ** 2 + (z - s[1]) ** 2; if (d < bd) { bd = d; b = j; } }); return b; };
  // the same cell above and below must belong to the same piece
  const mid = rs.length + 0.5, pair = (k) => (k < rs.length - 1 ? k : k <= rs.length + 1 ? rs.length - 2 : Math.max(0, K - 2 - k));
  const cell = (i, k) => shardOf((i + TH) % TH, Math.min(pair(k), rs.length - 2));
  const pos = [], nrm = [], sh = [], ed = [], idx = [], map = new Map(), cent = sites.map(() => [0, 0, 0]);
  for (let i = 0; i < TH; i++) for (let k = 0; k < rs.length - 1; k++) { const s = cell(i, k), r = (rs[k] + rs[k + 1]) / 2, a = ang(i + 0.5, r), w = r * (rs[k + 1] - rs[k]); cent[s][0] += Math.cos(a) * r * w; cent[s][1] += Math.sin(a) * r * w; cent[s][2] += w; }
  cent.forEach((c, j) => { const w = c[2] || 1; sites[j][0] = c[0] / w; sites[j][1] = c[1] / w; });
  const P = (i, k) => { const a = ang(i, prof[k][0]); return [Math.cos(a) * prof[k][0], prof[k][1], Math.sin(a) * prof[k][0]]; };
  const Nn = (i, k) => { const p = prof[Math.max(0, k - 1)], q = prof[Math.min(K - 1, k + 1)], dr = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dr, dy) || 1, a = ang(i, prof[k][0]); let nr = -dy / l, ny = dr / l; return [Math.cos(a) * nr, ny, Math.sin(a) * nr]; };
  const boundary = (i, k, s) => { for (const di of [-1, 0]) for (const dk of [-1, 0]) { const kk = k + dk; if (kk < 0 || kk >= K - 1) continue; if (cell(i + di, kk) !== s) return 0; } return 1; };
  const vert = (i, k, s) => { const key = `${i % TH},${k},${s}`; if (map.has(key)) return map.get(key); const id = pos.length / 3; pos.push(...P(i % TH, k)); nrm.push(...Nn(i % TH, k)); sh.push(sites[s][0], sites[s][1], sites[s][2], 0); ed.push(boundary(i % TH, k, s), 0); map.set(key, id); return id; };
  for (let i = 0; i < TH; i++) for (let k = 0; k < K - 1; k++) { const s = cell(i, k), a = vert(i, k, s), b = vert(i + 1, k, s), c = vert(i + 1, k + 1, s), d = vert(i, k + 1, s); if (k > 0) idx.push(a, b, c); if (k < K - 2) idx.push(a, c, d); else idx.push(a, c, d); }
  // broken faces between the pieces
  const wall = (a, b, c, d, s) => { const u = [b[0] - a[0], 0, b[2] - a[2]], l = Math.hypot(u[0], u[2]) || 1; let n = [u[2] / l, 0, -u[0] / l]; const mx = (a[0] + b[0]) / 2 - sites[s][0], mz = (a[2] + b[2]) / 2 - sites[s][1]; if (n[0] * mx + n[2] * mz < 0) n = [-n[0], 0, -n[2]]; const o = pos.length / 3; for (const p of [a, b, c, d]) { pos.push(...p); nrm.push(...n); sh.push(sites[s][0], sites[s][1], sites[s][2], 0); ed.push(0, 1); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  const under = (k) => K - 1 - k;
  for (let i = 0; i < TH; i++) for (let k = 0; k < rs.length - 1; k++) {
    const s = cell(i, k);
    for (const [s2, e0, e1] of [[cell(i + 1, k), [i + 1, k], [i + 1, k + 1]], [cell(i - 1, k), [i, k], [i, k + 1]], ...(k + 1 < rs.length - 1 ? [[cell(i, k + 1), [i, k + 1], [i + 1, k + 1]]] : []), ...(k > 0 ? [[cell(i, k - 1), [i, k], [i + 1, k]]] : [])]) if (s2 !== s) wall(P(e0[0] % TH, e0[1]), P(e1[0] % TH, e1[1]), P(e1[0] % TH, Math.min(K - 1, under(e1[1]))), P(e0[0] % TH, Math.min(K - 1, under(e0[1]))), s);
  }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('aShard', new THREE.Float32BufferAttribute(sh, 4)); g.setAttribute('aEdge', new THREE.Float32BufferAttribute(ed, 2)); g.setIndex(idx); g.userData.sites = raw; return g;
}

const lathe = (pts, seg) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg); return g; };
export function poleGeometry(n = 10) { // unit radius, top at 0, 30 long, a turned knob under the plate
  const p = [[0.6, -30], [0.6, -12], [0.62, -4], [0.66, -1.5], [0.7, -1.02], [1.5, -0.95], [1.5, -0.88], [0.8, -0.8], [0.9, -0.7], [1.7, -0.6], [0.95, -0.5], [0.62, -0.36], [0.75, -0.18], [2.3, -0.02], [2.2, 0.03]];
  const g = ig(lathe(p, n)); g.deleteAttribute('uv'); return g;
}
export function withPaint(g, paint) { const n = g.attributes.position.count, a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) a.set(paint, i * 4); const o = ig(g); o.deleteAttribute('uv'); o.setAttribute('aPaint', new THREE.BufferAttribute(a, 4, true)); return o; }
export const bead = (n = 14) => withPaint(new THREE.SphereGeometry(1, n, Math.round(n * 0.7)), [255, 0, 255, 0]);
export const rope = () => { const g = new THREE.CylinderGeometry(0.022, 0.022, 14, 6, 1); g.translate(0, 7, 0); return withPaint(g, [255, 0, 0, 0]); };
export const ringGeo = (n = 72) => { const g = new THREE.TorusGeometry(1, 0.085, n > 60 ? 16 : 10, n); const p = g.attributes.position.count, a = new Uint8Array(p * 4), pos = g.attributes.position; for (let i = 0; i < p; i++) { const t = Math.atan2(pos.getY(i), pos.getX(i)), r = Math.hypot(pos.getX(i), pos.getY(i)); a.set([255, 0, Math.abs(Math.sin(t * 6)) > 0.93 || r > 1.065 ? 255 : 0, 0], i * 4); } const o = ig(g); o.deleteAttribute('uv'); o.setAttribute('aPaint', new THREE.BufferAttribute(a, 4, true)); return o; };
export const shelf = () => { const s = new THREE.Shape(), w = 0.72, h = 0.1, r = 0.08; s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); for (const q of [0.6, 0.55, 0.5, 0.45, 0.4, -0.4, -0.45, -0.5, -0.55, -0.6]) s.lineTo(q, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h); const g = new THREE.ExtrudeGeometry(s, { depth: 17, bevelEnabled: false, curveSegments: 4 }); g.translate(0, 0, -8.5); g.rotateY(Math.PI / 2); const p = g.attributes.position, n = p.count, a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const z = Math.abs(p.getZ(i)); a.set([255, z > 0.43 && z < 0.52 && p.getY(i) > 0 ? 255 : 0, z > 0.64 ? 255 : 0, 0], i * 4); } const o = ig(g); o.deleteAttribute('uv'); o.setAttribute('aPaint', new THREE.BufferAttribute(a, 4, true)); return o; };

export function readModels(buf) {
  const dv = new DataView(buf), n = dv.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), base = 4 + n, out = {};
  for (const k in head.models) {
    const m = head.models[k], mk = (l) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf.slice(base + l.pos, base + l.pos + l.verts * 12)), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(buf.slice(base + l.nrm, base + l.nrm + l.verts * 4)), 4, true)); g.setAttribute('aPaint', new THREE.BufferAttribute(new Uint8Array(buf.slice(base + l.paint, base + l.paint + l.verts * 4)), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(buf.slice(base + l.idx, base + l.idx + l.tris * 6)), 1)); return g; };
    out[k] = { hi: mk(m.hi), lo: mk(m.lo), height: m.height, radius: m.radius, base: m.base };
  }
  return out;
}
