// Tile grid: collision, line of sight and A* pathfinding. Shared by server, client and bots.
// Tile values: 0 floor, 1 wall (blocked by props/rock), 2 water (blocked), 3 lava (blocked), 4 void (blocked)

export class Grid {
  constructor(w, h, tiles) {
    this.w = w; this.h = h;
    this.t = tiles || new Uint8Array(w * h).fill(1);
  }
  get(x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return 4; return this.t[y * this.w + x]; }
  set(x, y, v) { if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.t[y * this.w + x] = v; }
  blocked(tx, ty) { return this.get(tx, ty) !== 0; }
  walkable(px, py) { return !this.blocked(Math.floor(px), Math.floor(py)); }

  // Is a circle of radius r at (x,y) free of blocked tiles?
  free(x, y, r) {
    const x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (!this.blocked(tx, ty)) continue;
      const cx = x < tx ? tx : x > tx + 1 ? tx + 1 : x;
      const cy = y < ty ? ty : y > ty + 1 ? ty + 1 : y;
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy < r * r - 1e-6) return false;
    }
    return true;
  }

  resolve(x, y, r) {
    const x0 = Math.floor(x - r), x1 = Math.floor(x + r), y0 = Math.floor(y - r), y1 = Math.floor(y + r);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) {
      if (!this.blocked(tx, ty)) continue;
      const cx = x < tx ? tx : x > tx + 1 ? tx + 1 : x;
      const cy = y < ty ? ty : y > ty + 1 ? ty + 1 : y;
      let dx = x - cx, dy = y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2), push = (r - d) / d;
        x += dx * push; y += dy * push;
      } else {
        // centre inside tile: push out along the shortest axis
        const l = x - tx, rr = tx + 1 - x, u = y - ty, dd = ty + 1 - y;
        const m = Math.min(l, rr, u, dd);
        if (m === l) x = tx - r; else if (m === rr) x = tx + 1 + r; else if (m === u) y = ty - r; else y = ty + 1 + r;
      }
    }
    return [x, y];
  }

  // Move a circle by (dx,dy), sliding along walls.
  moveCircle(x, y, dx, dy, r) {
    const dist = Math.max(Math.abs(dx), Math.abs(dy));
    const steps = Math.max(1, Math.ceil(dist / 0.3));
    const sx = dx / steps, sy = dy / steps;
    for (let i = 0; i < steps; i++) {
      x += sx; [x, y] = this.resolve(x, y, r);
      y += sy; [x, y] = this.resolve(x, y, r);
    }
    return [x, y];
  }

  // Straight segment clear (sampled), optional clearance radius
  los(x0, y0, x1, y1, r = 0) {
    const dx = x1 - x0, dy = y1 - y0;
    const d = Math.hypot(dx, dy);
    const n = Math.max(1, Math.ceil(d / 0.25));
    for (let i = 0; i <= n; i++) {
      const x = x0 + dx * i / n, y = y0 + dy * i / n;
      if (r > 0 ? !this.free(x, y, r) : this.blocked(Math.floor(x), Math.floor(y))) return false;
    }
    return true;
  }

  // Cast a ray, return the furthest free point (for leaps/blinks/charges)
  castFree(x0, y0, x1, y1, r) {
    const dx = x1 - x0, dy = y1 - y0;
    const d = Math.hypot(dx, dy);
    const n = Math.max(1, Math.ceil(d / 0.2));
    let lx = x0, ly = y0;
    for (let i = 1; i <= n; i++) {
      const x = x0 + dx * i / n, y = y0 + dy * i / n;
      if (!this.free(x, y, r)) break;
      lx = x; ly = y;
    }
    return [lx, ly];
  }

  nearestFree(x, y, r = 0.45, maxR = 8) {
    if (this.free(x, y, r)) return [x, y];
    for (let rad = 0.5; rad <= maxR; rad += 0.5) {
      for (let a = 0; a < 16; a++) {
        const ang = a / 16 * Math.PI * 2;
        const px = x + Math.cos(ang) * rad, py = y + Math.sin(ang) * rad;
        if (this.free(px, py, r)) return [px, py];
      }
    }
    return [x, y];
  }

  // A* over tiles (8-connected, no corner cutting). Returns array of [x,y] waypoints (tile centres, smoothed) or null.
  findPath(sx, sy, tx, ty, maxNodes = 6000, r = 0.4) {
    const w = this.w, h = this.h;
    let gx = Math.floor(tx), gy = Math.floor(ty);
    const ox = Math.floor(sx), oy = Math.floor(sy);
    if (this.blocked(gx, gy)) {
      // find nearest walkable tile to goal
      let best = null, bd = 1e9;
      for (let dy = -8; dy <= 8; dy++) for (let dx = -8; dx <= 8; dx++) {
        if (!this.blocked(gx + dx, gy + dy)) { const d = dx * dx + dy * dy; if (d < bd) { bd = d; best = [gx + dx, gy + dy]; } }
      }
      if (!best) return null;
      [gx, gy] = best; tx = gx + 0.5; ty = gy + 0.5;
    }
    if (ox === gx && oy === gy) return [[tx, ty]];
    if (this.los(sx, sy, tx, ty, r)) return [[tx, ty]];
    const N = w * h;
    if (!this._g || this._g.length !== N) {
      this._g = new Float32Array(N); this._from = new Int32Array(N); this._stamp = new Uint32Array(N); this._closed = new Uint32Array(N); this._gen = 0;
    }
    const g = this._g, from = this._from, stamp = this._stamp, closed = this._closed;
    const gen = ++this._gen;
    const heap = []; // [f, idx]
    const push = (f, i) => { heap.push([f, i]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
    const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, rr = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (rr < heap.length && heap[rr][0] < heap[m][0]) m = rr; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
    const hfun = (x, y) => { const dx = Math.abs(x - gx), dy = Math.abs(y - gy); return (dx + dy) + (1.4142 - 2) * Math.min(dx, dy); };
    const start = oy * w + ox;
    g[start] = 0; stamp[start] = gen; from[start] = -1;
    push(hfun(ox, oy), start);
    let found = -1, expanded = 0;
    const goal = gy * w + gx;
    while (heap.length) {
      const [, cur] = pop();
      if (closed[cur] === gen) continue;
      closed[cur] = gen;
      if (cur === goal) { found = cur; break; }
      if (++expanded > maxNodes) break;
      const cx = cur % w, cy = (cur / w) | 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const nx = cx + dx, ny = cy + dy;
        if (this.blocked(nx, ny)) continue;
        if (dx && dy && (this.blocked(cx + dx, cy) || this.blocked(cx, cy + dy))) continue;
        const ni = ny * w + nx;
        if (closed[ni] === gen) continue;
        const ng = g[cur] + (dx && dy ? 1.4142 : 1);
        if (stamp[ni] !== gen || ng < g[ni]) {
          stamp[ni] = gen; g[ni] = ng; from[ni] = cur;
          push(ng + hfun(nx, ny), ni);
        }
      }
    }
    if (found < 0) return null;
    const pts = [];
    for (let i = found; i !== -1 && i !== start; i = from[i]) pts.push([i % w + 0.5, ((i / w) | 0) + 0.5]);
    pts.reverse();
    pts[pts.length - 1] = [tx, ty];
    // string pulling
    const out = [];
    let ax = sx, ay = sy, i = 0;
    while (i < pts.length) {
      let j = pts.length - 1;
      while (j > i && !this.los(ax, ay, pts[j][0], pts[j][1], r)) j--;
      out.push(pts[j]);
      ax = pts[j][0]; ay = pts[j][1];
      i = j + 1;
    }
    return out;
  }
}

// Encode/decode tiles for the wire (RLE as array of [value, count] flattened)
export function encodeTiles(t) {
  const out = [];
  let v = t[0], n = 0;
  for (let i = 0; i < t.length; i++) {
    if (t[i] === v && n < 65000) n++; else { out.push(v, n); v = t[i]; n = 1; }
  }
  out.push(v, n);
  return out;
}
export function decodeTiles(rle, size) {
  const t = new Uint8Array(size);
  let p = 0;
  for (let i = 0; i < rle.length; i += 2) { t.fill(rle[i], p, p + rle[i + 1]); p += rle[i + 1]; }
  return t;
}
