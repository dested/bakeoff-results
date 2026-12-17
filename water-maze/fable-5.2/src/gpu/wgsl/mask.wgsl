// Walls (one height per border between maze cells) -> solid cells, and how much water a cell sees when full.
@group(0) @binding(0) var<uniform> P : Params;
@group(0) @binding(1) var<storage, read> walls : array<vec4f>;      // right wall, wall below, open, sky above (top row)
@group(0) @binding(2) var<storage, read_write> solid : array<u32>;
@group(0) @binding(3) var<storage, read_write> rest : array<f32>;

fn W(i : i32, j : i32) -> vec4f {
  let pi = i32(P.pitch); let M = i32(P.nx) / pi; let N = i32(P.ny) / pi;
  if (j < 0 && i >= 0 && i < M) { let s = walls[u32(i)].w; return vec4f(1.0 - s, 1.0 - s, s, 0.0); }   // open sky over the cup
  if (i < 0 || i >= M || j < 0 || j >= N) { return vec4f(1.0, 1.0, 0.0, 0.0); }
  return walls[u32(i + j * M)];
}
@compute @workgroup_size(16, 16) fn mask(@builtin(global_invocation_id) id : vec3u) {
  let pi = i32(P.pitch); let x = i32(id.x); let y = i32(id.y);
  let i = x / pi; let j = y / pi;
  let hw = i32(round(P.pitch * 3.0 / 32.0));
  let lx = x - i * pi; let ly = y - j * pi;
  var s = W(i, j).z < 0.5;
  if (x == 0 || x == i32(P.nx) - 1 || y == i32(P.ny) - 1) { s = true; }
  if (!s) {
    let L = lx < hw; let R = lx >= pi - hw; let U = ly < hw; let D = ly >= pi - hw;
    let t = 0.5;
    if (L && W(i - 1, j).x > t) { s = true; }
    if (R && W(i, j).x > t) { s = true; }
    if (U && W(i, j - 1).y > t) { s = true; }
    if (D && W(i, j).y > t) { s = true; }
    if ((L || R) && (U || D)) {           // the post where up to four walls meet
      let a = select(i, i - 1, L); let b = select(j, j - 1, U);
      if (max(max(W(a, b).x, W(a, b + 1).x), max(W(a, b).y, W(a + 1, b).y)) > t) { s = true; }
    }
  }
  solid[id.x + id.y * P.nx] = u32(s);
}
fn o(i : i32, j : i32) -> f32 {
  if (i < 0 || j < 0 || i >= i32(P.nx) || j >= i32(P.ny)) { return 0.0; }
  return 1.0 - f32(solid[u32(i) + u32(j) * P.nx]);
}
// Average of the four face weights of a cell when every open cell around it holds `ppc` evenly spread particles.
@compute @workgroup_size(16, 16) fn restw(@builtin(global_invocation_id) id : vec3u) {
  let i = i32(id.x); let j = i32(id.y);
  var s = 0.0;
  for (var a = -1; a <= 1; a++) { for (var b = -1; b <= 1; b++) {
    let hat = array<f32, 3>(0.125, 0.75, 0.125);      // kernel centred on the cell
    let two = array<f32, 3>(0.25, 0.5, 0.25);         // mean of the kernels on its two faces
    s += o(i + a, j + b) * 0.5 * (two[a + 1] * hat[b + 1] + hat[a + 1] * two[b + 1]);
  } }
  rest[id.x + id.y * P.nx] = s;
}
