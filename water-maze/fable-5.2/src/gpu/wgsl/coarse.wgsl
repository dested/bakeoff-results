// Exact solve on the coarsest level (one unknown per maze cell): a sparse LDL^T whose elimination order,
// fill-in and operation lists were compiled in JavaScript (coarse.js) when the maze was built.  Corridor graphs
// are nearly trees, so everything collapses into ~a dozen parallel rounds inside a single workgroup.
struct H { n : u32, nnz : u32, levels : u32, pad : u32 };
@group(0) @binding(0) var<uniform> h : H;
@group(0) @binding(1) var<storage, read> prog : array<u32>;       // see coarse.js for the layout
@group(0) @binding(2) var<storage, read_write> val : array<f32>;
@group(0) @binding(3) var<storage, read> A : array<vec4f>;
@group(0) @binding(4) var<storage, read> b : array<f32>;
@group(0) @binding(5) var<storage, read_write> z : array<f32>;
@group(0) @binding(6) var<storage, read_write> t : array<f32>;

@compute @workgroup_size(256) fn factor(@builtin(local_invocation_index) l : u32) {
  // scatter the matrix: prog[initOff + 2k] = (cell << 2 | component)  or 0xffffffff for pure fill-in
  let io = prog[0];
  for (var k = l; k < h.nnz; k += 256u) {
    let s = prog[io + k];
    var v = 0.0;
    if (s != 0xffffffffu) {
      let a = A[s >> 2u];
      if ((s & 3u) == 2u) { v = select(1.0, a.z, a.w > 0.0); } else if ((s & 3u) == 0u) { v = -a.x; } else { v = -a.y; }
    }
    val[k] = v;
  }
  workgroupBarrier(); storageBarrier();
  let lo = prog[1]; let so = prog[2];
  for (var lev = 0u; lev < h.levels; lev++) {
    // pivots of this level: store their inverse
    let n0 = prog[lo + lev]; let n1 = prog[lo + lev + 1u];
    for (var k = n0 + l; k < n1; k += 256u) { let d = val[k]; val[k] = select(0.0, 1.0 / d, d > 1e-4); }
    workgroupBarrier(); storageBarrier();
    let t0 = prog[so + lev]; let t1 = prog[so + lev + 1u];
    for (var k = t0 + l; k < t1; k += 256u) {
      let tp = prog[3] + k * 3u;
      let dst = prog[tp]; var v = val[dst];
      for (var q = prog[tp + 1u]; q < prog[tp + 2u]; q++) {
        let o = prog[4] + q * 3u;
        v -= val[prog[o]] * val[prog[o + 1u]] * val[prog[o + 2u]];
      }
      val[dst] = v;
    }
    workgroupBarrier(); storageBarrier();
  }
}
@compute @workgroup_size(128) fn solve(@builtin(local_invocation_index) l : u32) {
  // prog[5]: node -> cell,  prog[6]: lower lists, prog[7]: upper lists (ptr arrays first, then (val, node) pairs)
  let lo = prog[1];
  for (var lev = 0u; lev < h.levels; lev++) {
    let n0 = prog[lo + lev]; let n1 = prog[lo + lev + 1u];
    for (var k = n0 + l; k < n1; k += 128u) {
      var v = b[prog[prog[5] + k]];
      for (var q = prog[prog[6] + k]; q < prog[prog[6] + k + 1u]; q++) { let o = prog[8] + q * 2u; v -= val[prog[o]] * t[prog[o + 1u]]; }
      t[k] = v * val[k];
    }
    workgroupBarrier(); storageBarrier();
  }
  for (var e = 0u; e < h.levels; e++) {
    let lev = h.levels - 1u - e;
    let n0 = prog[lo + lev]; let n1 = prog[lo + lev + 1u];
    for (var k = n0 + l; k < n1; k += 128u) {
      var v = 0.0;
      for (var q = prog[prog[7] + k]; q < prog[prog[7] + k + 1u]; q++) { let o = prog[9] + q * 2u; v += val[prog[o]] * t[prog[o + 1u]]; }
      t[k] -= v * val[k];
    }
    workgroupBarrier(); storageBarrier();
  }
  for (var k = l; k < h.n; k += 128u) { let c = prog[prog[5] + k]; z[c] = select(0.0, t[k], A[c].w > 0.0); }
}

// With the walls down (or moving) the graph is an open board: dense fill-in, but also nothing hard left to solve.
// Red-black relaxation in workgroup memory is enough there.  The order is palindromic, which keeps it symmetric for CG.
var<workgroup> zw : array<f32, 4000>;
@compute @workgroup_size(256) fn relax(@builtin(local_invocation_index) l : u32) {
  let n = h.n; let w = h.nnz;                       // cells, width
  for (var k = l; k < n; k += 256u) { zw[k] = 0.0; }
  workgroupBarrier();
  for (var s = 0u; s < h.levels; s++) {
    for (var k = l; k < n; k += 256u) {
      let x = k % w; let y = k / w;
      if (((x + y + s) & 1u) != 0u) { continue; }
      let a = A[k];
      if (a.w == 0.0) { continue; }
      var v = b[k];
      if (a.x > 0.0) { v += a.x * zw[k + 1u]; }
      if (a.y > 0.0) { v += a.y * zw[k + w]; }
      if (x > 0u) { v += A[k - 1u].x * zw[k - 1u]; }
      if (y > 0u) { v += A[k - w].y * zw[k - w]; }
      zw[k] = v * a.w;
    }
    workgroupBarrier();
  }
  for (var k = l; k < n; k += 256u) { z[k] = zw[k]; }
}
