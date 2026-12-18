// Small merged-geometry builder used for static architecture (vertex colour + emissive per vertex).
import * as THREE from 'three';

export class GeoBuilder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.emit = []; }
  quad(a, b, c, d, n, col, em = null) {
    for (const v of [a, b, c, a, c, d]) {
      this.pos.push(v[0], v[1], v[2]); this.nor.push(n[0], n[1], n[2]);
      this.col.push(col[0], col[1], col[2]);
      this.emit.push(em ? em[0] : 0, em ? em[1] : 0, em ? em[2] : 0);
    }
  }
  /** Axis-aligned box; faces = bitmask of +x,-x,+y,-y,+z,-z to emit. */
  box(cx, cy, cz, w, h, d, col, em = null, faces = 63) {
    const x0 = cx - w / 2, x1 = cx + w / 2, y0 = cy - h / 2, y1 = cy + h / 2, z0 = cz - d / 2, z1 = cz + d / 2;
    if (faces & 1) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], col, em);
    if (faces & 2) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], col, em);
    if (faces & 4) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], col, em);
    if (faces & 8) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], col, em);
    if (faces & 16) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], col, em);
    if (faces & 32) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], col, em);
  }
  /** Square-section bar from p0 to p1 with thickness t (any direction). */
  bar(p0, p1, t, col, em = null) {
    const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
    const L = Math.hypot(d[0], d[1], d[2]) || 1;
    d[0] /= L; d[1] /= L; d[2] /= L;
    const ref = Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    let u = [d[1] * ref[2] - d[2] * ref[1], d[2] * ref[0] - d[0] * ref[2], d[0] * ref[1] - d[1] * ref[0]];
    const ul = Math.hypot(u[0], u[1], u[2]); u = u.map((v) => v / ul);
    const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    const h = t / 2;
    const c = (e, su, sv) => [e[0] + u[0] * su * h + v[0] * sv * h, e[1] + u[1] * su * h + v[1] * sv * h, e[2] + u[2] * su * h + v[2] * sv * h];
    const A = [c(p0, -1, -1), c(p0, 1, -1), c(p0, 1, 1), c(p0, -1, 1)], B = [c(p1, -1, -1), c(p1, 1, -1), c(p1, 1, 1), c(p1, -1, 1)];
    const neg = (n) => [-n[0], -n[1], -n[2]];
    this.quad(A[0], A[1], B[1], B[0], neg(v), col, em);
    this.quad(A[1], A[2], B[2], B[1], u, col, em);
    this.quad(A[2], A[3], B[3], B[2], v, col, em);
    this.quad(A[3], A[0], B[0], B[3], neg(u), col, em);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('aEmit', new THREE.Float32BufferAttribute(this.emit, 3));
    g.computeBoundingSphere();
    return g;
  }
}
