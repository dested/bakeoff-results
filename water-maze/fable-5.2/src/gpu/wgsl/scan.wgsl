// Exclusive prefix sum, three levels of 256.
struct ScanP { n : u32, aOff : u32, bOff : u32, total : u32 };
@group(0) @binding(0) var<uniform> Q : ScanP;
@group(0) @binding(1) var<storage, read_write> A : array<u32>;
@group(0) @binding(2) var<storage, read_write> B : array<u32>;
@group(0) @binding(3) var<storage, read_write> total : array<u32>;
var<workgroup> w : array<u32, 256>;
fn prefix(l : u32) {
  // Hillis-Steele would double the work; a plain Sklansky sweep keeps it to 8 steps.
  for (var s = 1u; s < 256u; s = s << 1u) {
    if ((l & s) != 0u) { w[l] += w[(l & ~(s * 2u - 1u)) + s - 1u]; }
    workgroupBarrier();
  }
}
@compute @workgroup_size(256) fn reduce(@builtin(local_invocation_index) l : u32, @builtin(workgroup_id) g : vec3u) {
  let i = g.x * 256u + l;
  if (i < Q.n) { w[l] = A[i]; } else { w[l] = 0u; }
  workgroupBarrier();
  prefix(l);
  if (l == 255u) { B[g.x] = w[255]; }
}
@compute @workgroup_size(256) fn down(@builtin(local_invocation_index) l : u32, @builtin(workgroup_id) g : vec3u) {
  let i = g.x * 256u + l;
  if (i < Q.n) { w[l] = A[i]; } else { w[l] = 0u; }
  workgroupBarrier();
  prefix(l);
  if (i < Q.n) { let base = B[g.x]; if (l == 0u) { A[i] = base; } else { A[i] = base + w[l - 1u]; } }
}
@compute @workgroup_size(256) fn top(@builtin(local_invocation_index) l : u32, @builtin(workgroup_id) g : vec3u) {
  let i = l;
  if (i < Q.n) { w[l] = A[i]; } else { w[l] = 0u; }
  workgroupBarrier();
  prefix(l);
  if (i < Q.n) { if (l == 0u) { A[i] = 0u; } else { A[i] = w[l - 1u]; } }
  if (l == 255u) { total[0] = w[255]; }
}
