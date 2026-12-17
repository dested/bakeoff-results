// Simplify and pack meshes into one small binary the game loads at start.
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';

export async function slim(m, target) {
  await MeshoptSimplifier.ready; MeshoptSimplifier.useExperimentalFeatures = true; await MeshoptEncoder.ready;
  const n = m.P.length / 3; let I = m.I;
  if (I.length / 3 > target) {
    const A = new Float32Array(n * 7);
    for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) A[i * 7 + j] = m.N[i * 3 + j]; for (let j = 0; j < 4; j++) A[i * 7 + 3 + j] = m.C[i * 4 + j]; }
    I = MeshoptSimplifier.simplifyWithAttributes(I, m.P, 3, A, 7, [0.6, 0.6, 0.6, 1, 1, 1, 0.5], null, target * 3, 0.05)[0];
  }
  const J = new Uint32Array(I); const r = MeshoptEncoder.reorderMesh(J, true, true);
  const rm = r[0], cnt = r[1];
  const pick = (S, w, T = Float32Array) => { const o = new T(cnt * w); for (let i = 0; i < n; i++) if (rm[i] !== 0xffffffff) for (let j = 0; j < w; j++) o[rm[i] * w + j] = S[i * w + j]; return o; };
  return { P: pick(m.P, 3), N: pick(m.N, 3), C: pick(m.C, 4), I: J, bones: m.bones ? { idx: pick(m.bones.idx, 4, Uint8Array), wgt: pick(m.bones.wgt, 4) } : null, extra: m.extra ? pick(m.extra, 4) : null, meta: m.meta };
}

export function pack(models) {
  const head = {}, chunks = []; let off = 0;
  const put = (buf) => { const b = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength), at = off; chunks.push(b); off += b.length; const pad = (4 - (off % 4)) % 4; if (pad) { chunks.push(new Uint8Array(pad)); off += pad; } return at; };
  for (const [name, m] of Object.entries(models)) {
    const n = m.P.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { lo[j] = Math.min(lo[j], m.P[i * 3 + j]); hi[j] = Math.max(hi[j], m.P[i * 3 + j]); }
    const s = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 65535;
    const p = new Uint16Array(n * 4), q = new Int8Array(n * 4), c = new Uint8Array(n * 4);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < 3; j++) { p[i * 4 + j] = Math.round((m.P[i * 3 + j] - lo[j]) / s); q[i * 4 + j] = Math.round(m.N[i * 3 + j] * 127); }
      for (let j = 0; j < 4; j++) c[i * 4 + j] = Math.round(m.C[i * 4 + j] * 255);
    }
    const h = { n, i: m.I.length, lo, hi, s, p: put(p), q: put(q), c: put(c), x: put(n < 65536 ? new Uint16Array(m.I) : new Uint32Array(m.I)), meta: m.meta };
    if (m.bones) { h.bi = put(m.bones.idx); const w = new Uint8Array(n * 4); for (let i = 0; i < n * 4; i++) w[i] = Math.round(m.bones.wgt[i] * 255); h.bw = put(w); }
    if (m.extra) { const w = new Uint8Array(n * 4); for (let i = 0; i < n * 4; i++) w[i] = Math.round(m.extra[i] * 255); h.ex = put(w); }
    head[name] = h;
  }
  let js = new TextEncoder().encode(JSON.stringify(head)); const padded = new Uint8Array(Math.ceil((js.length + 4) / 4) * 4 - 4).fill(32); padded.set(js);
  const out = new Uint8Array(4 + padded.length + off); new DataView(out.buffer).setUint32(0, padded.length, true); out.set(padded, 4);
  let o = 4 + padded.length; for (const ch of chunks) { out.set(ch, o); o += ch.length; }
  return out;
}
