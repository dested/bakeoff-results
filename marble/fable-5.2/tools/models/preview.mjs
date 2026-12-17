// node preview.mjs out.png [names,comma] [hi|lo] [cell] [cols]  - software-rendered contact sheet (IN=path of .bin)
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const [out = '/tmp/models-scratch/sheet.png', list, lod = 'hi', cell = '260', cols = '6', mode = ''] = process.argv.slice(2);
const buf = readFileSync(process.env.IN || join(here, '../../src/assets/models.bin')), hl = buf.readUInt32LE(0), H = JSON.parse(buf.subarray(4, 4 + hl).toString()), P0 = 4 + hl;
if (P0 % 4) throw Error('misaligned payload');
const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
const names = list && list !== 'all' ? list.split(',') : Object.keys(H.models), C = +cell, SS = 2, K = Math.min(+cols, names.length), rows = Math.ceil(names.length / K);
const VIEWS = process.env.VIEWS ? process.env.VIEWS.split(';').map((s) => s.split(',').map(Number)) : mode === 'spin' ? [[0, 8], [60, 8], [120, 8], [180, 8], [240, 8], [300, 8]] : [[32, 14], [90, 5], [205, 38]];
const W = K * C, HH = rows * VIEWS.length * C, img = new Uint8Array(W * HH * 3);
const { sqrt, max, min, abs, sin, cos, PI, floor, ceil } = Math;
const norm = (a) => { const l = sqrt(a[0] ** 2 + a[1] ** 2 + a[2] ** 2); return [a[0] / l, a[1] / l, a[2] / l]; }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function shade(N, V, p, right, up, fwd) {
  let base = [0.93, 0.94, 0.95], metal = 0; const ao = p[0];
  if (p[1] > 0.5) base = [0.35, 0.62, 0.6]; if (p[3] > 0.5) base = [0.05, 0.07, 0.16]; if (p[2] > 0.5) { base = [0.95, 0.68, 0.25]; metal = 1; }
  const L = norm([right[0] * -0.5 + up[0] * 0.75 - fwd[0] * 0.6, right[1] * -0.5 + up[1] * 0.75 - fwd[1] * 0.6, right[2] * -0.5 + up[2] * 0.75 - fwd[2] * 0.6]);
  const nl = dot(N, L), nv = max(0, dot(N, V)), R = [2 * dot(N, V) * N[0] - V[0], 2 * dot(N, V) * N[1] - V[1], 2 * dot(N, V) * N[2] - V[2]];
  const dif = 0.28 + 0.2 * (N[1] * 0.5 + 0.5) + 0.5 * max(0, nl * 0.75 + 0.25), fr = 0.05 + 0.6 * (1 - nv) ** 4;
  let env = [0.30 + 0.35 * max(0, R[1]), 0.33 + 0.38 * max(0, R[1]), 0.38 + 0.42 * max(0, R[1])]; if (R[1] < 0) env = [0.2, 0.18, 0.17];
  let win = 0; const c = dot(R, L);
  if (c > 0.2) { const U = norm(cross([0, 1, 0], L)), Vv = cross(L, U), a = dot(R, U) / c, b = dot(R, Vv) / c; if (abs(a) < 0.34 && abs(b) < 0.42 && abs(a) > 0.025 && abs(b - 0.08) > 0.025) win = 1; }
  const col = [0, 0, 0]; for (let i = 0; i < 3; i++) { const d = base[i] * dif * (0.25 + 0.75 * ao) * ao ** 0.35; col[i] = metal ? base[i] * (0.35 * dif + 1.1 * env[i]) * (0.3 + 0.7 * ao) + win * 0.8 : d * (1 - fr) + env[i] * fr * ao + win * 0.85; }
  return col;
}
names.forEach((n, mi) => VIEWS.forEach(([az, el], vi) => {
  const m = H.models[n], L = m[lod], S = C * SS;
  const pos = new Float32Array(ab, P0 + L.pos, L.verts * 3), nrm = new Int8Array(ab, P0 + L.nrm, L.verts * 4), pt = new Uint8Array(ab, P0 + L.paint, L.verts * 4), idx = new Uint16Array(ab, P0 + L.idx, L.tris * 3);
  const b = [9, 9, 9, -9, -9, -9]; for (let i = 0; i < pos.length; i++) { b[i % 3] = min(b[i % 3], pos[i]); b[3 + (i % 3)] = max(b[3 + (i % 3)], pos[i]); }
  const ctr = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], rad = sqrt((b[3] - b[0]) ** 2 + (b[4] - b[1]) ** 2 + (b[5] - b[2]) ** 2) / 2;
  const a = (az * PI) / 180, e = (el * PI) / 180, back = [sin(a) * cos(e), sin(e), cos(a) * cos(e)], fwd = back.map((x) => -x), right = norm(cross(fwd, [0, 1, 0])), up = cross(right, fwd), dist = 4.2 * rad, eye = ctr.map((c, i) => c + back[i] * dist), foc = S * 0.5 / (rad * 0.93 / dist);
  const Z = new Float32Array(S * S).fill(1e9), col = new Float32Array(S * S * 3);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const g = 0.3 + 0.16 * (1 - y / S); col.set([g * 0.82, g * 0.95, g * 1.05], (y * S + x) * 3); }
  const sx = new Float32Array(L.verts), sy = sx.slice(), sz = sx.slice();
  for (let i = 0; i < L.verts; i++) { const d = [pos[i * 3] - eye[0], pos[i * 3 + 1] - eye[1], pos[i * 3 + 2] - eye[2]], z = dot(d, fwd); sz[i] = z; sx[i] = S / 2 + (foc * dot(d, right)) / z; sy[i] = S / 2 - (foc * dot(d, up)) / z; }
  for (let t = 0; t < L.tris; t++) {
    const i = idx[t * 3], j = idx[t * 3 + 1], k = idx[t * 3 + 2], A = (sx[j] - sx[i]) * (sy[k] - sy[i]) - (sx[k] - sx[i]) * (sy[j] - sy[i]);
    if (A >= 0) continue; // CCW front faces are negative with y down
    const x0 = max(0, floor(min(sx[i], sx[j], sx[k]))), x1 = min(S - 1, ceil(max(sx[i], sx[j], sx[k]))), y0 = max(0, floor(min(sy[i], sy[j], sy[k]))), y1 = min(S - 1, ceil(max(sy[i], sy[j], sy[k])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5, u = ((sx[k] - sx[j]) * (py - sy[j]) - (px - sx[j]) * (sy[k] - sy[j])) / A, v = ((sx[i] - sx[k]) * (py - sy[k]) - (px - sx[k]) * (sy[i] - sy[k])) / A, w = 1 - u - v;
      if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue;
      const z = u * sz[i] + v * sz[j] + w * sz[k], o = y * S + x; if (z >= Z[o]) continue; Z[o] = z;
      const N = mode === 'flat' ? norm(cross([pos[j * 3] - pos[i * 3], pos[j * 3 + 1] - pos[i * 3 + 1], pos[j * 3 + 2] - pos[i * 3 + 2]], [pos[k * 3] - pos[i * 3], pos[k * 3 + 1] - pos[i * 3 + 1], pos[k * 3 + 2] - pos[i * 3 + 2]])) : norm([0, 1, 2].map((q) => u * nrm[i * 4 + q] + v * nrm[j * 4 + q] + w * nrm[k * 4 + q]));
      const V = norm([-((px - S / 2) / foc) * right[0] + ((py - S / 2) / foc) * up[0] - fwd[0], -((px - S / 2) / foc) * right[1] + ((py - S / 2) / foc) * up[1] - fwd[1], -((px - S / 2) / foc) * right[2] + ((py - S / 2) / foc) * up[2] - fwd[2]]);
      const p = [0, 1, 2, 3].map((q) => (u * pt[i * 4 + q] + v * pt[j * 4 + q] + w * pt[k * 4 + q]) / 255);
      let c = shade(N, V, p, right, up, fwd); if (mode === 'wire' && min(u, v, w) < 0.06) c = [0, 0, 0]; col.set(c, o * 3);
    }
  }
  const ox = (mi % K) * C, oy = (floor(mi / K) * VIEWS.length + vi) * C;
  for (let y = 0; y < C; y++) for (let x = 0; x < C; x++) for (let q = 0; q < 3; q++) { let s = 0; for (let g = 0; g < SS; g++) for (let h = 0; h < SS; h++) s += min(1, max(0, col[((y * SS + g) * S + x * SS + h) * 3 + q])); s /= SS * SS; img[((oy + y) * W + ox + x) * 3 + q] = 255 * s ** (1 / 1.5); }
}));
const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const b = Buffer.concat([Buffer.from(t), d]), c = Buffer.alloc(4); c.writeUInt32BE(crc(b)); return Buffer.concat([l, b, c]); };
const raw = Buffer.alloc(HH * (W * 3 + 1)); for (let y = 0; y < HH; y++) Buffer.from(img.buffer, y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1);
const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(HH, 4); ih[8] = 8; ih[9] = 2;
writeFileSync(out, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
console.log(out, names.join(' '));
