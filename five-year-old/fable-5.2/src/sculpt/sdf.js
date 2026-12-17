// A tiny sculpting kit. Shapes are blended as signed distances, turned into a
// smooth mesh with surface nets, and carry colour, ambient occlusion and bone
// weights along with them. Runs in Node at build time (see tools/bake.mjs).
//
//   const s = new Sculpt({ cell: 0.02 });
//   s.ball([0,1,0], 0.5, { color:'#ff88aa', k:0.1, bone:1 });
//   s.egg([0,1,0], [0.5,0.4,0.6], { rot:[0,0,0.3] });         // ellipsoid
//   s.rod([0,0,0],[0,1,0], 0.2, 0.1, {...});                   // tapered capsule
//   s.box([0,0,0],[hx,hy,hz], round, {...}); s.ring(c,R,r,{}); s.cyl(c,r,halfH,round,{})
//   any shape: { sub:true } carves; { mirror:true } also adds its x-mirror (bone2 = bone for the mirror)
//   s.paint([0,1,0],[rx,ry,rz], '#fff', {soft:0.1})            // colour only
//   s.anchor('eyeL', [from], [dir])                            // finds the surface along a ray
//   const mesh = s.build();

export const hex = (h) => {
  if (Array.isArray(h)) return h;
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
};

const EGG = 0, ROD = 1, BOX = 2, RING = 3, CYL = 4, FN = 5;

function rotMat(r) { // XYZ euler -> row-major inverse (transpose) so we can take world->local
  const [x, y, z] = r, cx = Math.cos(x), sx = Math.sin(x), cy = Math.cos(y), sy = Math.sin(y), cz = Math.cos(z), sz = Math.sin(z);
  // R = Rz*Ry*Rx
  const m = [
    cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx,
    sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx,
    -sy, cy * sx, cy * cx];
  return [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
}

export class Sculpt {
  constructor({ cell = 0.02, k = 0.05, aoScale = 1, aoStrength = 1, pad } = {}) {
    Object.assign(this, { cell, k, aoScale, aoStrength, pad: pad ?? cell * 4 });
    this.prims = []; this.paints = []; this.anchors = {}; this.anchorReq = []; this.numBones = 1;
  }
  _add(p, o = {}) {
    p.k = o.k ?? this.k; p.kc = o.kc ?? p.k * 0.6; p.color = hex(o.color ?? '#ffffff'); p.bone = o.bone ?? 0;
    p.sub = !!o.sub; p.keep = !!o.keepColor; p.m = o.rot ? rotMat(o.rot) : null;
    if (p.sub && o.color === undefined) p.keep = true;
    this.prims.push(p); this.numBones = Math.max(this.numBones, p.bone + 1);
    if (o.mirror) {
      const { mirror, ...rest } = o;
      const q = { ...p, c: p.c && [-p.c[0], p.c[1], p.c[2]] };
      if (p.a) { q.a = [-p.a[0], p.a[1], p.a[2]]; q.b = [-p.b[0], p.b[1], p.b[2]]; }
      if (o.rot) q.m = rotMat([o.rot[0], -o.rot[1], -o.rot[2]]);
      q.bone = o.bone2 ?? p.bone; this.numBones = Math.max(this.numBones, q.bone + 1);
      if (p.fn) { const f = p.fn; q.fn = (x, y, z) => f(-x, y, z); }
      this.prims.push(q);
    }
    return this;
  }
  ball(c, r, o) { return this._add({ t: EGG, c, r: [r, r, r], R: r }, o); }
  egg(c, r, o) { return this._add({ t: EGG, c, r, R: Math.max(...r) }, o); }
  rod(a, b, r1, r2, o) {
    const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const L = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    return this._add({ t: ROD, a, b, r1, r2, c, R: L / 2 + Math.max(r1, r2) }, o);
  }
  box(c, h, round = 0.02, o) { return this._add({ t: BOX, c, h, round, R: Math.hypot(...h) }, o); }
  ring(c, R, r, o) { return this._add({ t: RING, c, r1: R, r2: r, R: R + r }, o); } // lies in xz plane before rot
  cyl(c, r, hh, round = 0.02, o) { return this._add({ t: CYL, c, r1: r, hh, round, R: Math.hypot(r, hh) }, o); }
  fn(c, R, fn, o) { return this._add({ t: FN, c, R, fn }, o); } // custom distance fn(x,y,z) in local space around c
  paint(c, r, color, { soft = 0.05, mirror, rot, amount = 1 } = {}) {
    r = Array.isArray(r) ? r : [r, r, r];
    this.paints.push({ c, r, color: hex(color), soft, amount, m: rot ? rotMat(rot) : null });
    if (mirror) this.paints.push({ c: [-c[0], c[1], c[2]], r, color: hex(color), soft, amount, m: rot ? rotMat([rot[0], -rot[1], -rot[2]]) : null });
    return this;
  }
  anchor(name, from, dir) { this.anchorReq.push([name, from, dir]); return this; }

  _prim(p, x, y, z) {
    if (p.t === ROD) {
      const a = p.a, b = p.b; const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
      const px = x - a[0], py = y - a[1], pz = z - a[2];
      let h = (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz + 1e-9); h = h < 0 ? 0 : h > 1 ? 1 : h;
      const dx = px - bx * h, dy = py - by * h, dz = pz - bz * h;
      return Math.sqrt(dx * dx + dy * dy + dz * dz) - (p.r1 + (p.r2 - p.r1) * h);
    }
    let lx = x - p.c[0], ly = y - p.c[1], lz = z - p.c[2];
    if (p.m) { const m = p.m, a = lx, b = ly, c = lz; lx = m[0] * a + m[1] * b + m[2] * c; ly = m[3] * a + m[4] * b + m[5] * c; lz = m[6] * a + m[7] * b + m[8] * c; }
    switch (p.t) {
      case EGG: {
        const [a, b, c] = p.r;
        if (a === b && b === c) return Math.sqrt(lx * lx + ly * ly + lz * lz) - a;
        const k0 = Math.sqrt((lx / a) ** 2 + (ly / b) ** 2 + (lz / c) ** 2);
        const k1 = Math.sqrt((lx / (a * a)) ** 2 + (ly / (b * b)) ** 2 + (lz / (c * c)) ** 2);
        return k1 < 1e-9 ? -Math.min(a, b, c) : k0 * (k0 - 1) / k1;
      }
      case BOX: {
        const qx = Math.abs(lx) - p.h[0] + p.round, qy = Math.abs(ly) - p.h[1] + p.round, qz = Math.abs(lz) - p.h[2] + p.round;
        const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
        return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - p.round;
      }
      case RING: { const q = Math.sqrt(lx * lx + lz * lz) - p.r1; return Math.sqrt(q * q + ly * ly) - p.r2; }
      case CYL: {
        const qx = Math.sqrt(lx * lx + lz * lz) - p.r1 + p.round, qy = Math.abs(ly) - p.hh + p.round;
        const ox = Math.max(qx, 0), oy = Math.max(qy, 0);
        return Math.min(Math.max(qx, qy), 0) + Math.sqrt(ox * ox + oy * oy) - p.round;
      }
      case FN: return p.fn(lx, ly, lz);
    }
  }
  dist(x, y, z, list = this.prims) {
    let d = 1e3;
    for (let i = 0; i < list.length; i++) {
      const p = list[i]; const e = this._prim(p, x, y, z);
      if (p.sub) {
        const k = p.k; if (k <= 0) { d = Math.max(d, -e); continue; }
        const h = Math.max(0, Math.min(1, 0.5 - 0.5 * (d + e) / k)); d = d + (-e - d) * h + k * h * (1 - h);
      } else {
        const k = p.k; if (k <= 0 || d > 100) { d = Math.min(d, e); continue; }
        const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (d - e) / k)); d = d + (e - d) * h - k * h * (1 - h);
      }
    }
    return d;
  }
  // colour and bone weights at a point on the surface
  shade(x, y, z, out, w) {
    let d = 1e3, r = 1, g = 1, b = 1; w.fill(0); w[0] = 1; let first = true;
    for (const p of this.prims) {
      const e = this._prim(p, x, y, z);
      let h, hc;
      if (p.sub) {
        const k = Math.max(p.k, 1e-4); h = Math.max(0, Math.min(1, 0.5 - 0.5 * (d + e) / k));
        d = d + (-e - d) * h + k * h * (1 - h); if (p.keep) continue; hc = h;
      } else {
        const k = Math.max(p.k, 1e-4), kc = Math.max(p.kc, 1e-4);
        if (first) { h = hc = 1; d = e; }
        else {
          h = Math.max(0, Math.min(1, 0.5 + 0.5 * (d - e) / k)); hc = Math.max(0, Math.min(1, 0.5 + 0.5 * (d - e) / kc));
          d = d + (e - d) * h - k * h * (1 - h);
        }
        // bones blend over a wider band than the shape for soft joints
        const kb = Math.max(k, 0.06), hb = first ? 1 : Math.max(0, Math.min(1, 0.5 + 0.5 * ((d + k * h * (1 - h)) - e + (e - d) * 0) / kb));
        const ww = first ? 1 : Math.max(h, 0) * 0.5 + hb * 0.5;
        for (let i = 0; i < w.length; i++) w[i] *= 1 - ww; w[p.bone] += ww;
        first = false;
      }
      if (!p.keep) { r += (p.color[0] - r) * hc; g += (p.color[1] - g) * hc; b += (p.color[2] - b) * hc; }
    }
    for (const p of this.paints) {
      let lx = x - p.c[0], ly = y - p.c[1], lz = z - p.c[2];
      if (p.m) { const m = p.m, A = lx, B = ly, C = lz; lx = m[0] * A + m[1] * B + m[2] * C; ly = m[3] * A + m[4] * B + m[5] * C; lz = m[6] * A + m[7] * B + m[8] * C; }
      const q = (Math.sqrt((lx / p.r[0]) ** 2 + (ly / p.r[1]) ** 2 + (lz / p.r[2]) ** 2) - 1) * Math.min(...p.r);
      let h = Math.max(0, Math.min(1, 0.5 - q / Math.max(p.soft, 1e-4))); h = h * h * (3 - 2 * h) * p.amount;
      r += (p.color[0] - r) * h; g += (p.color[1] - g) * h; b += (p.color[2] - b) * h;
    }
    out[0] = r; out[1] = g; out[2] = b;
  }
  grad(x, y, z, o) {
    const e = this.cell * 0.35;
    const a = this.dist(x + e, y - e, z - e), b = this.dist(x - e, y - e, z + e), c = this.dist(x - e, y + e, z - e), d = this.dist(x + e, y + e, z + e);
    o[0] = a - b - c + d; o[1] = -a - b + c + d; o[2] = -a + b - c + d;
    const l = Math.hypot(o[0], o[1], o[2]) || 1; o[0] /= l; o[1] /= l; o[2] /= l; return o;
  }
  build() {
    const { cell, pad } = this;
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const p of this.prims) {
      if (p.sub) continue;
      let r = [p.R, p.R, p.R];
      if (p.t === EGG && !p.m) r = p.r;
      const pts = p.t === ROD ? [[p.a, p.r1], [p.b, p.r2]].map(([c, q]) => [c, [q, q, q]]) : [[p.c, r]];
      for (const [c, q] of pts) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], c[i] - q[i]); hi[i] = Math.max(hi[i], c[i] + q[i]); }
    }
    for (let i = 0; i < 3; i++) { lo[i] -= pad; hi[i] += pad; }
    const nx = Math.ceil((hi[0] - lo[0]) / cell) + 1, ny = Math.ceil((hi[1] - lo[1]) / cell) + 1, nz = Math.ceil((hi[2] - lo[2]) / cell) + 1;
    const grid = new Float32Array(nx * ny * nz).fill(1);
    // coarse blocks, skipping the ones that are clearly inside or outside
    const B = 6, kmax = Math.max(...this.prims.map(p => p.k), 0);
    for (let bz = 0; bz < nz; bz += B) for (let by = 0; by < ny; by += B) for (let bx = 0; bx < nx; bx += B) {
      const cx = lo[0] + (bx + B / 2) * cell, cy = lo[1] + (by + B / 2) * cell, cz = lo[2] + (bz + B / 2) * cell;
      const rad = B * 0.87 * cell + cell;
      const d0 = this.dist(cx, cy, cz);
      const skip = Math.abs(d0) > rad * 2.4 + 0.02;
      // prims that matter in this block
      const list = skip ? null : this.prims.filter(p => {
        const dc = p.t === FN || p.sub ? 0 : this._prim(p, cx, cy, cz); return dc < rad * 2 + kmax + 0.05;
      });
      for (let z = bz; z < Math.min(nz, bz + B); z++) for (let y = by; y < Math.min(ny, by + B); y++) for (let x = bx; x < Math.min(nx, bx + B); x++)
        grid[x + nx * (y + ny * z)] = skip ? d0 : this.dist(lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell, list);
    }
    // surface nets
    const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
    const G = (x, y, z) => grid[x + nx * (y + ny * z)];
    for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
      let n = 0, sx = 0, sy = 0, sz = 0, mask = 0; const v = [];
      for (let i = 0; i < 8; i++) { const q = G(x + (i & 1), y + (i >> 1 & 1), z + (i >> 2)); v.push(q); if (q < 0) mask |= 1 << i; }
      if (mask === 0 || mask === 255) continue;
      for (let i = 0; i < 8; i++) for (const ax of [1, 2, 4]) {
        if (i & ax) continue; const j = i | ax; if ((v[i] < 0) === (v[j] < 0)) continue;
        const t = v[i] / (v[i] - v[j]);
        sx += (i & 1) + (ax === 1 ? t : 0); sy += (i >> 1 & 1) + (ax === 2 ? t : 0); sz += (i >> 2) + (ax === 4 ? t : 0); n++;
      }
      vid[x + nx * (y + ny * z)] = pos.length / 3;
      pos.push(lo[0] + (x + sx / n) * cell, lo[1] + (y + sy / n) * cell, lo[2] + (z + sz / n) * cell);
    }
    const V = (x, y, z) => vid[x + nx * (y + ny * z)];
    const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d); };
    for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
      const s = G(x, y, z) < 0;
      if (s !== G(x + 1, y, z) < 0) quad(V(x, y - 1, z - 1), V(x, y, z - 1), V(x, y, z), V(x, y - 1, z), !s);
      if (s !== G(x, y + 1, z) < 0) quad(V(x - 1, y, z - 1), V(x - 1, y, z), V(x, y, z), V(x, y, z - 1), !s);
      if (s !== G(x, y, z + 1) < 0) quad(V(x - 1, y - 1, z), V(x, y - 1, z), V(x, y, z), V(x - 1, y, z), !s);
    }
    const N = pos.length / 3, normal = new Float32Array(N * 3), color = new Float32Array(N * 3), ao = new Float32Array(N);
    const sIdx = new Uint8Array(N * 4), sW = new Float32Array(N * 4), g = [0, 0, 0], c = [0, 0, 0], w = new Float32Array(this.numBones);
    const S = this.aoScale;
    for (let i = 0; i < N; i++) {
      let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      for (let it = 0; it < 2; it++) { this.grad(x, y, z, g); let d = this.dist(x, y, z); d = Math.max(-cell * 0.5, Math.min(cell * 0.5, d)); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; }
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; this.grad(x, y, z, g); normal.set(g, i * 3);
      this.shade(x, y, z, c, w); color.set(c, i * 3);
      let occ = 0, sca = 1; for (let k = 1; k <= 5; k++) { const h = (0.015 + 0.06 * k) * S; occ += Math.max(0, h - this.dist(x + g[0] * h, y + g[1] * h, z + g[2] * h)) * sca / S; sca *= 0.72; }
      ao[i] = Math.max(0.25, Math.min(1, 1 - occ * 1.9 * this.aoStrength));
      const order = [...w.keys()].sort((a, b) => w[b] - w[a]).slice(0, 4); let sum = 0; order.forEach(o => sum += w[o]);
      order.forEach((o, j) => { sIdx[i * 4 + j] = o; sW[i * 4 + j] = w[o] / (sum || 1); });
    }
    const anchors = {};
    for (const [name, from, dir] of this.anchorReq) {
      const l = Math.hypot(...dir), dd = dir.map(q => q / l); let t = 0;
      for (let i = 0; i < 500; i++) { const d = this.dist(from[0] + dd[0] * t, from[1] + dd[1] * t, from[2] + dd[2] * t); if (d < 1e-4) break; t += Math.min(0.12, Math.max(d * 0.7, 1e-4)); if (t > 14) break; }
      const p = [from[0] + dd[0] * t, from[1] + dd[1] * t, from[2] + dd[2] * t]; anchors[name] = { p, n: [...this.grad(...p, [0, 0, 0])] };
    }
    return { position: new Float32Array(pos), normal, color, ao, index: N > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), skinIndex: sIdx, skinWeight: sW, anchors, bones: this.numBones };
  }
}
